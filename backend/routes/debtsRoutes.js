import express from 'express';
import { Debts } from '../models/debts.js';
import { Spent } from '../models/spent.js';
import { User } from '../models/user.js';
import { History } from '../models/history.js';
import { saveWeekSpent } from './spentRoutes.js';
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

// Create debt
router.post('/', async (req, res) => {
  const userId = req.userId;
  const { nameDebts, totalDebt, interestOption, percentageInterest } = req.body;

  const principal = parseAmount(totalDebt);
  const interestPct = parseAmount(percentageInterest);
  const hasInterest = Number(interestOption) === 1;

  if (typeof nameDebts !== 'string' || !nameDebts.trim()) {
    return res.status(400).json({ message: 'El nombre de la deuda es requerido', status: 'error' });
  }

  if (!isPositiveAmount(principal)) {
    return res.status(400).json({ message: 'El monto debe ser mayor a 0', status: 'error' });
  }

  if (hasInterest && (!isPositiveAmount(interestPct) || interestPct > 100)) {
    return res
      .status(400)
      .json({ message: 'El porcentaje de interés debe estar entre 1 y 100', status: 'error' });
  }

  try {
    const newDebt = new Debts({
      user_id: userId,
      nameDebts: nameDebts.trim(),
      totalDebt: round2(principal * (1 + (hasInterest ? interestPct : 0) / 100)),
      interest: hasInterest ? 1 : 0,
      percentageInterest: hasInterest ? interestPct : 0,
      saveDebtTotal: principal,
      percentagePaid: 0,
    });

    await newDebt.save();
    const userDebts = await Debts.find({ user_id: userId }).select('-user_id -__v -interest');

    return res
      .status(201)
      .json({ message: 'Debt added successfully', status: 'success', userDebts });
  } catch (error) {
    if (error.code === 11000) {
      return res
        .status(400)
        .json({ message: 'Ya existe una deuda con ese nombre', status: 'error' });
    }
    console.error('Error adding debt:', error);
    return res.status(500).json({ message: 'Error adding debt', status: 'error' });
  }
});

// Update debt
router.put('/', async (req, res) => {
  const userId = req.userId;
  const { nameDebt, amountPaid, coinSelected } = req.body;

  const amount = parseAmount(amountPaid);

  if (typeof nameDebt !== 'string' || !nameDebt.trim()) {
    return res.status(400).json({ message: 'El nombre de la deuda es requerido', status: 'error' });
  }

  if (!isPositiveAmount(amount)) {
    return res.status(400).json({ message: 'El monto debe ser mayor a 0', status: 'error' });
  }

  // La tasa la pone el servidor: el cliente ya no puede manipularla.
  let rate = null;

  if (coinSelected === 'Bs') {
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
    let updatedDebt;

    await withTransaction(async (session) => {
      const debt = await withSession(
        Debts.findOne({ user_id: userId, nameDebts: nameDebt }).select('-user_id -__v'),
        session,
      );

      if (!debt) {
        throw new HttpError(404, 'Deuda no encontrada', { status: 'error' });
      }

      const spent = await withSession(Spent.findOne({ user_id: userId }), session);
      const user = await withSession(User.findById(userId), session);

      if (!user) throw new HttpError(404, 'Usuario no encontrado', { status: 'error' });
      if (!spent) {
        throw new HttpError(404, 'Usuario de gasto no encontrado', { status: 'error' });
      }

      const remaining = round2(debt.totalDebt - debt.totalPaid);
      if (amount > remaining) {
        throw new HttpError(401, 'El monto ingresado excede el monto de la deuda', {
          status: 'error',
          debt,
        });
      }

      const deduction = coinSelected === 'Bs' ? round2(amount * rate) : amount;

      user.totalMoney = subtractAmount(user.totalMoney, deduction);
      await user.save(sessionOptions(session));

      await saveWeekSpent(spent, deduction, session);

      const history = new History({
        user_id: userId,
        nameMovement: 'Deuda',
        typeOperation: 'Spent',
        money: deduction,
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

    const currentDebts = await Debts.find({ user_id: userId }).select('-user_id -__v -interest');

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

// Get all debts for a user
router.get('/', async (req, res) => {
  try {
    const userDebts = await Debts.find({ user_id: req.userId }).select('-user_id -__v -interest');

    return res.status(200).json({ userDebts, status: 'success' });
  } catch (error) {
    console.error('Error fetching debts:', error);
    return res.status(500).json({ message: 'Error fetching debts', status: 'error' });
  }
});

export default router;
