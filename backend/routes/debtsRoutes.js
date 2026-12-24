import express from 'express';
import mongoose from 'mongoose';
import { Debts } from '../models/debts.js';
import { Spent } from '../models/spent.js';
import { User } from '../models/user.js';
import { History } from '../models/history.js';
import { createSpentDoc, saveWeekSpent } from './spentRoutes.js';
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
import {
  ensureSpentCurrency,
  ensureUserCurrency,
  parseCurrency,
  primaryCurrency,
} from '../utils/currency.js';
import { ensureBalanceSettings } from '../utils/balanceSettings.js';
import { convertOperationAmount } from '../utils/primaryCurrency.js';

const router = express.Router();

const parseDebtPayload = (body = {}) => {
  const name = typeof body.nameDebts === 'string' ? body.nameDebts.trim() : '';
  const principal = parseAmount(body.totalDebt);
  const interestPct = parseAmount(body.percentageInterest);
  const hasInterest = Number(body.interestOption) === 1;
  const currency = parseCurrency(body.currency);

  if (!name) throw new HttpError(400, 'El nombre de la deuda es requerido');
  if (!isPositiveAmount(principal)) throw new HttpError(400, 'El monto debe ser mayor a 0');

  if (hasInterest && (!isPositiveAmount(interestPct) || interestPct > 100)) {
    throw new HttpError(400, 'El porcentaje de interés debe estar entre 1 y 100');
  }

  return { name, principal, interestPct, hasInterest, currency };
};

// Create debt
router.post('/', async (req, res) => {
  const userId = req.userId;

  try {
    const { name, principal, interestPct, hasInterest, currency } = parseDebtPayload(req.body);
    const user = await User.findById(userId).select('preferredCurrency');

    if (!user) {
      return res.status(404).json({ message: 'Usuario no encontrado', status: 'error' });
    }

    const stored = await convertOperationAmount(user, principal, currency);

    const newDebt = new Debts({
      user_id: userId,
      nameDebts: name,
      totalDebt: round2(stored.amount * (1 + (hasInterest ? interestPct : 0) / 100)),
      interest: hasInterest ? 1 : 0,
      percentageInterest: hasInterest ? interestPct : 0,
      saveDebtTotal: stored.amount,
      percentagePaid: 0,
      currency: stored.currency,
    });

    await newDebt.save();
    const userDebts = await Debts.find({ user_id: userId }).select('-user_id -__v');

    return res
      .status(201)
      .json({ message: 'Debt added successfully', status: 'success', userDebts });
  } catch (error) {
    if (error instanceof HttpError) {
      return res.status(error.status).json({ message: error.message, status: 'error' });
    }
    if (error.code === 11000) {
      return res
        .status(400)
        .json({ message: 'Ya existe una deuda con ese nombre', status: 'error' });
    }
    console.error('Error adding debt:', error);
    return res.status(500).json({ message: 'Error adding debt', status: 'error' });
  }
});

// Registrar un abono (en la moneda de la deuda)
router.put('/', async (req, res) => {
  const userId = req.userId;
  const { nameDebt, amountPaid } = req.body;
  const amount = parseAmount(amountPaid);

  if (typeof nameDebt !== 'string' || !nameDebt.trim()) {
    return res.status(400).json({ message: 'El nombre de la deuda es requerido', status: 'error' });
  }

  if (!isPositiveAmount(amount)) {
    return res.status(400).json({ message: 'El monto debe ser mayor a 0', status: 'error' });
  }

  try {
    let updatedDebt;

    await withTransaction(async (session) => {
      const debt = await withSession(
        Debts.findOne({ user_id: userId, nameDebts: nameDebt }).select('-user_id -__v'),
        session,
      );

      if (!debt) {
        throw new HttpError(404, 'Deuda no encontrada', { status: 'error' });
      }

      const spentDoc = await withSession(Spent.findOne({ user_id: userId }), session);
      const user = await withSession(User.findById(userId), session);

      if (!user) throw new HttpError(404, 'Usuario no encontrado', { status: 'error' });

      let spent = spentDoc;
      if (!spent) {
        const [created] = await Spent.create([createSpentDoc(userId)], sessionOptions(session));
        spent = created;
      }

      ensureUserCurrency(user);
      ensureBalanceSettings(user);
      ensureSpentCurrency(spent, primaryCurrency(user));

      const remaining = round2(debt.totalDebt);
      if (amount > remaining) {
        throw new HttpError(401, 'El monto ingresado excede el monto de la deuda', {
          status: 'error',
          debt,
        });
      }

      const currency = debt.currency || 'VES';

      if (user.balanceSettings.debts) {
        user.balances[currency] = subtractAmount(user.balances[currency], amount);
      }

      await user.save(sessionOptions(session));

      await saveWeekSpent(spent, amount, currency, session);

      const history = new History({
        user_id: userId,
        nameMovement: 'Deuda',
        typeOperation: 'Spent',
        money: amount,
        currency,
      });
      await history.save(sessionOptions(session));

      debt.totalPaid = addAmount(debt.totalPaid, amount);
      debt.totalDebt = subtractAmount(debt.totalDebt, amount);
      debt.percentagePaid =
        debt.interest == 0
          ? percentage(debt.totalPaid, debt.saveDebtTotal)
          : percentage(subtractAmount(debt.saveDebtTotal, debt.totalDebt), debt.saveDebtTotal);

      await debt.save(sessionOptions(session));
      updatedDebt = debt;
    });

    const currentDebts = await Debts.find({ user_id: userId }).select('-user_id -__v');

    return res.status(200).json({
      message: 'Debt updated successfully',
      status: 'success',
      currentDebts,
      debt: updatedDebt,
    });
  } catch (error) {
    if (error instanceof HttpError) {
      return res
        .status(error.status)
        .json({ message: error.message, status: 'error', ...error.extra });
    }

    console.error('Error updating debt:', error);
    return res.status(500).json({ message: 'Error updating debt', status: 'error' });
  }
});

// Editar una deuda (nombre, monto original, interés y moneda)
router.put('/:id', async (req, res) => {
  const userId = req.userId;
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({ message: 'Identificador de deuda inválido', status: 'error' });
  }

  try {
    const { name, principal, interestPct, hasInterest, currency } = parseDebtPayload(req.body);
    const user = await User.findById(userId).select('preferredCurrency');

    if (!user) {
      return res.status(404).json({ message: 'Usuario no encontrado', status: 'error' });
    }

    const stored = await convertOperationAmount(user, principal, currency);
    const debt = await Debts.findOne({ _id: id, user_id: userId });

    if (!debt) {
      return res.status(404).json({ message: 'Deuda no encontrada', status: 'error' });
    }

    const paid = round2(Number(debt.totalPaid) || 0);

    if (paid > 0 && stored.currency !== (debt.currency || 'VES')) {
      return res.status(400).json({
        message: 'No puedes cambiar la moneda de una deuda con pagos registrados',
        status: 'error',
      });
    }

    const newInitial = round2(stored.amount * (1 + (hasInterest ? interestPct : 0) / 100));

    if (paid > newInitial) {
      return res.status(400).json({
        message: 'Los pagos registrados superan el nuevo monto de la deuda',
        status: 'error',
      });
    }

    const remaining = round2(newInitial - paid);

    debt.nameDebts = name;
    debt.saveDebtTotal = stored.amount;
    debt.interest = hasInterest ? 1 : 0;
    debt.percentageInterest = hasInterest ? interestPct : 0;
    debt.currency = stored.currency;
    debt.totalDebt = remaining;
    debt.percentagePaid = hasInterest
      ? percentage(subtractAmount(stored.amount, remaining), stored.amount)
      : percentage(paid, stored.amount);

    await debt.save();

    const userDebts = await Debts.find({ user_id: userId }).select('-user_id -__v');

    return res
      .status(200)
      .json({ message: 'Deuda actualizada', status: 'success', userDebts, debt });
  } catch (error) {
    if (error instanceof HttpError) {
      return res.status(error.status).json({ message: error.message, status: 'error' });
    }
    if (error.code === 11000) {
      return res
        .status(400)
        .json({ message: 'Ya existe una deuda con ese nombre', status: 'error' });
    }

    console.error('Error editing debt:', error);
    return res.status(500).json({ message: 'Error editing debt', status: 'error' });
  }
});

// Eliminar una deuda
router.delete('/:id', async (req, res) => {
  const userId = req.userId;
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({ message: 'Identificador de deuda inválido', status: 'error' });
  }

  try {
    const deleted = await Debts.findOneAndDelete({ _id: id, user_id: userId });

    if (!deleted) {
      return res.status(404).json({ message: 'Deuda no encontrada', status: 'error' });
    }

    const userDebts = await Debts.find({ user_id: userId }).select('-user_id -__v');

    return res.status(200).json({ message: 'Deuda eliminada', status: 'success', userDebts });
  } catch (error) {
    console.error('Error deleting debt:', error);
    return res.status(500).json({ message: 'Error deleting debt', status: 'error' });
  }
});

// Get all debts for a user
router.get('/', async (req, res) => {
  try {
    const userDebts = await Debts.find({ user_id: req.userId }).select('-user_id -__v');

    return res.status(200).json({ userDebts, status: 'success' });
  } catch (error) {
    console.error('Error fetching debts:', error);
    return res.status(500).json({ message: 'Error fetching debts', status: 'error' });
  }
});

export default router;
