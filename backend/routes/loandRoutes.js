import express from 'express';
import mongoose from 'mongoose';
import { Loans } from '../models/loans.js';
import { User } from '../models/user.js';
import { saveWeekIncome } from './incomeRoutes.js';
import { History } from '../models/history.js';
import {
  addAmount,
  isPositiveAmount,
  parseAmount,
  percentage,
  round2,
  subtractAmount,
} from '../utils/money.js';
import { HttpError } from '../utils/httpError.js';
import { sessionOptions, withSession, withTransaction } from '../utils/transactions.js';
import { ensureUserCurrency, parseCurrency } from '../utils/currency.js';
import { ensureBalanceSettings } from '../utils/balanceSettings.js';
import { convertOperationAmount } from '../utils/primaryCurrency.js';

const router = express.Router();

const remainingOf = (loan) => subtractAmount(loan.totalLoanded, loan.totalPaid);

// Get loan by type
router.get('/type/:type_loan', async (req, res) => {
  const userId = req.userId;
  const { type_loan } = req.params;

  try {
    const loan = await Loans.find({ user_id: userId, typeLoand: type_loan }).sort({
      createAt: -1,
    });

    return res.status(200).json({ loan });
  } catch (error) {
    console.log('Ha ocurrido un error al obtener los prestamos: ', error);
    return res.status(400).json({ message: 'Ocurrio un error en el servidor' });
  }
});

// Get all loans
router.get('/', async (req, res) => {
  try {
    const allLoans = await Loans.find({ user_id: req.userId }).sort({ createAt: -1 });

    return res.status(200).json({ allLoans });
  } catch (error) {
    console.log('Ocurrio un error al obtener los prestamos: ', error);
    return res.status(400).json({ message: 'Ocurrio un error en el servidor' });
  }
});

// New loan
router.post('/', async (req, res) => {
  const userId = req.userId;
  const { nameLoand, amountLoand, typeLoand } = req.body;

  const amount = parseAmount(amountLoand);

  if (typeof nameLoand !== 'string' || !nameLoand.trim()) {
    return res.status(400).json({ message: 'El nombre del préstamo es requerido' });
  }

  if (!isPositiveAmount(amount)) {
    return res.status(400).json({ message: 'El monto debe ser mayor a 0' });
  }

  if (typeof typeLoand !== 'string' || !typeLoand.trim()) {
    return res.status(400).json({ message: 'La categoría es requerida' });
  }

  let currency;
  try {
    currency = parseCurrency(req.body.currency);
  } catch (error) {
    if (error instanceof HttpError) {
      return res.status(error.status).json({ message: error.message });
    }
    throw error;
  }

  const normalizedName = nameLoand.trim();

  try {
    // El nombre identifica al préstamo en los abonos: debe ser único por usuario.
    const duplicate = await Loans.exists({ user_id: userId, nameLoand: normalizedName });

    if (duplicate) {
      return res
        .status(409)
        .json({ message: 'Ya existe un préstamo con ese nombre para este usuario' });
    }

    const user = await User.findById(userId).select('preferredCurrency');
    if (!user) {
      return res.status(404).json({ message: 'Usuario no encontrado' });
    }

    const stored = await convertOperationAmount(user, amount, currency);

    const newLoand = new Loans({
      user_id: userId,
      nameLoand: normalizedName,
      totalLoanded: stored.amount,
      typeLoand: typeLoand.trim(),
      currency: stored.currency,
    });

    await newLoand.save();

    const allLoans = await Loans.find({ user_id: userId }).sort({ createAt: -1 });

    return res.status(200).json({
      message: 'Se ha creado el préstamo con éxito',
      allLoans,
    });
  } catch (error) {
    console.log('Ocurrio un error al registrar el préstamo: ', error);
    return res.status(400).json({ message: 'Ocurrio un error en el servidor' });
  }
});

// Pay loan (legacy: solo actualiza el préstamo, sin mover saldo)
router.put('/', async (req, res) => {
  const userId = req.userId;
  const { nameLoand, amountLoand } = req.body;

  const amount = parseAmount(amountLoand);

  if (typeof nameLoand !== 'string' || !nameLoand.trim()) {
    return res.status(400).json({ message: 'El nombre del préstamo es requerido' });
  }

  if (!isPositiveAmount(amount)) {
    return res.status(400).json({ message: 'El monto debe ser mayor a 0' });
  }

  try {
    const loan = await Loans.findOne({ user_id: userId, nameLoand });

    if (!loan) {
      return res.status(404).json({ message: 'Préstamo no encontrado' });
    }

    if (amount > remainingOf(loan)) {
      return res.status(401).json({
        message: 'El monto ingresado excede el monto del préstamo',
        status: 'error',
        loan,
      });
    }

    loan.totalPaid = addAmount(loan.totalPaid, amount);
    loan.percentage = percentage(loan.totalPaid, loan.totalLoanded);
    await loan.save();

    return res.status(200).json({
      message: 'El préstamo se actualizó correctamente',
      loan,
    });
  } catch (error) {
    console.log('Ocurrio un error al actualizar: ', error);
    return res.status(400).json({ message: 'Ocurrio un error en el servidor' });
  }
});

// Register a loan payment received (abono): suma al saldo en la moneda del préstamo
router.put('/payment', async (req, res) => {
  const userId = req.userId;
  const { nameLoand, amountLoand } = req.body;

  const amount = parseAmount(amountLoand);

  if (typeof nameLoand !== 'string' || !nameLoand.trim()) {
    return res.status(400).json({ message: 'El nombre del préstamo es requerido' });
  }

  if (!isPositiveAmount(amount)) {
    return res.status(400).json({ message: 'El monto debe ser mayor a 0' });
  }

  try {
    let updatedLoan;

    await withTransaction(async (session) => {
      const loan = await withSession(Loans.findOne({ user_id: userId, nameLoand }), session);
      const userFind = await withSession(User.findById(userId), session);

      if (!loan) throw new HttpError(404, 'Préstamo no encontrado', { status: 'error' });
      if (!userFind) throw new HttpError(404, 'Usuario no encontrado', { status: 'error' });

      if (amount > remainingOf(loan)) {
        throw new HttpError(401, 'El monto ingresado excede el monto del préstamo', {
          status: 'error',
          loan,
        });
      }

      ensureUserCurrency(userFind);
      ensureBalanceSettings(userFind);

      const currency = loan.currency || 'VES';

      if (userFind.balanceSettings.loans) {
        userFind.balances[currency] = addAmount(userFind.balances[currency], amount);
      }

      saveWeekIncome(userFind, amount, currency);
      await userFind.save(sessionOptions(session));

      const history = new History({
        user_id: userId,
        nameMovement: 'Pago préstamo',
        typeOperation: 'Income',
        money: amount,
        currency,
      });
      await history.save(sessionOptions(session));

      loan.totalPaid = addAmount(loan.totalPaid, amount);
      loan.percentage = percentage(loan.totalPaid, loan.totalLoanded);
      await loan.save(sessionOptions(session));

      updatedLoan = loan;
    });

    const allLoans = await Loans.find({ user_id: userId });

    return res.status(200).json({
      message: 'Éxito al actualizar el préstamo',
      currentLoans: allLoans,
      loan: updatedLoan,
    });
  } catch (error) {
    if (error instanceof HttpError) {
      return res
        .status(error.status)
        .json({ message: error.message, status: 'error', ...error.extra });
    }

    console.log('Ha ocurrido un error al agregar préstamo: ', error);
    return res.status(500).json({ message: 'Ocurrio un error en el servidor' });
  }
});

// Editar un préstamo (nombre, monto original, categoría y moneda)
router.put('/:id', async (req, res) => {
  const userId = req.userId;
  const { id } = req.params;
  const { nameLoand, amountLoand, typeLoand } = req.body;

  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({ message: 'Identificador de préstamo inválido' });
  }

  const amount = parseAmount(amountLoand);

  if (typeof nameLoand !== 'string' || !nameLoand.trim()) {
    return res.status(400).json({ message: 'El nombre del préstamo es requerido' });
  }

  if (!isPositiveAmount(amount)) {
    return res.status(400).json({ message: 'El monto debe ser mayor a 0' });
  }

  if (typeof typeLoand !== 'string' || !typeLoand.trim()) {
    return res.status(400).json({ message: 'La categoría es requerida' });
  }

  let currency;
  try {
    currency = parseCurrency(req.body.currency);
  } catch (error) {
    if (error instanceof HttpError) {
      return res.status(error.status).json({ message: error.message });
    }
    throw error;
  }

  const normalizedName = nameLoand.trim();

  try {
    const user = await User.findById(userId).select('preferredCurrency');
    if (!user) {
      return res.status(404).json({ message: 'Usuario no encontrado' });
    }

    const stored = await convertOperationAmount(user, amount, currency);
    const loan = await Loans.findOne({ _id: id, user_id: userId });

    if (!loan) return res.status(404).json({ message: 'Préstamo no encontrado' });

    const paid = round2(Number(loan.totalPaid) || 0);

    if (paid > 0 && stored.currency !== (loan.currency || 'VES')) {
      return res.status(400).json({
        message: 'No puedes cambiar la moneda de un préstamo con abonos registrados',
      });
    }

    if (paid > stored.amount) {
      return res.status(400).json({
        message: 'Los abonos registrados superan el nuevo monto del préstamo',
      });
    }

    const duplicate = await Loans.exists({
      user_id: userId,
      nameLoand: normalizedName,
      _id: { $ne: id },
    });

    if (duplicate) {
      return res.status(409).json({
        message: 'Ya existe un préstamo con ese nombre para este usuario',
      });
    }

    loan.nameLoand = normalizedName;
    loan.totalLoanded = stored.amount;
    loan.typeLoand = typeLoand.trim();
    loan.currency = stored.currency;
    loan.percentage = percentage(paid, stored.amount);

    await loan.save();

    const allLoans = await Loans.find({ user_id: userId }).sort({ createAt: -1 });

    return res.status(200).json({ message: 'Préstamo actualizado', currentLoans: allLoans, loan });
  } catch (error) {
    console.log('Ha ocurrido un error al editar préstamo: ', error);
    return res.status(500).json({ message: 'Ocurrio un error en el servidor' });
  }
});

// Eliminar un préstamo
router.delete('/:id', async (req, res) => {
  const userId = req.userId;
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({ message: 'Identificador de préstamo inválido' });
  }

  try {
    const deleted = await Loans.findOneAndDelete({ _id: id, user_id: userId });

    if (!deleted) return res.status(404).json({ message: 'Préstamo no encontrado' });

    const allLoans = await Loans.find({ user_id: userId }).sort({ createAt: -1 });

    return res.status(200).json({ message: 'Préstamo eliminado', currentLoans: allLoans });
  } catch (error) {
    console.log('Ha ocurrido un error al eliminar préstamo: ', error);
    return res.status(500).json({ message: 'Ocurrio un error en el servidor' });
  }
});

export default router;
