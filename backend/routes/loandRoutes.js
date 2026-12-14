import express from 'express';
import { Loans } from '../models/loans.js';
import { User } from '../models/user.js';
import { saveWeekIncome } from './incomeRoutes.js';
import { History } from '../models/history.js';
import { getBcvRate } from '../services/exchangeRate.js';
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

  const normalizedName = nameLoand.trim();

  try {
    // El nombre identifica al préstamo en los abonos: debe ser único por usuario.
    const duplicate = await Loans.exists({ user_id: userId, nameLoand: normalizedName });

    if (duplicate) {
      return res
        .status(409)
        .json({ message: 'Ya existe un préstamo con ese nombre para este usuario' });
    }

    const newLoand = new Loans({
      user_id: userId,
      nameLoand: normalizedName,
      totalLoanded: amount,
      typeLoand: typeLoand.trim(),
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
      Message: 'El préstamo se actualizó correctamente',
      loan,
    });
  } catch (error) {
    console.log('Ocurrio un error al actualizar: ', error);
    return res.status(400).json({ message: 'Ocurrio un error en el servidor' });
  }
});

// Register a loan payment received (abono): suma al saldo del usuario
router.put('/payment', async (req, res) => {
  const userId = req.userId;
  const { nameLoand, amountLoand, currentCoin } = req.body;

  const amount = parseAmount(amountLoand);

  if (typeof nameLoand !== 'string' || !nameLoand.trim()) {
    return res.status(400).json({ message: 'El nombre del préstamo es requerido' });
  }

  if (!isPositiveAmount(amount)) {
    return res.status(400).json({ message: 'El monto debe ser mayor a 0' });
  }

  let rate = null;

  if (currentCoin === 'Bs') {
    try {
      rate = await getBcvRate();
    } catch {
      return res.status(503).json({
        message: 'No se pudo obtener la tasa de cambio. Inténtalo más tarde.',
        status: 'error',
      });
    }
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

      const credit = currentCoin === 'Bs' ? round2(amount * rate) : amount;

      userFind.totalMoney = addAmount(userFind.totalMoney, credit);
      saveWeekIncome(userFind, credit);
      await userFind.save(sessionOptions(session));

      const history = new History({
        user_id: userId,
        nameMovement: 'Pago préstamo',
        typeOperation: 'Income',
        money: credit,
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

export default router;
