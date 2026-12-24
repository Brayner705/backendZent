import express from 'express';
import { User } from '../models/user.js';
import { History } from '../models/history.js';
import { addAmount, isPositiveAmount, parseAmount, round2 } from '../utils/money.js';
import { HttpError } from '../utils/httpError.js';
import { sessionOptions, withSession, withTransaction } from '../utils/transactions.js';
import {
  addToWeekMap,
  ensureUserCurrency,
  normalizeBalances,
  normalizeWeeks,
  parseCurrency,
  weekTotals,
} from '../utils/currency.js';
import { convertOperationAmount } from '../utils/primaryCurrency.js';

const router = express.Router();

export const incomeSummary = (user, history) => {
  const weeks = normalizeWeeks(user.weeklyIncome);

  return { weeks, totals: weekTotals(weeks), history };
};

// Registrar un ingreso
router.put('/', async (req, res) => {
  const userId = req.userId;
  const { nameMovement, money } = req.body;

  try {
    const amount = parseAmount(money);
    const currency = parseCurrency(req.body.currency);

    if (typeof nameMovement !== 'string' || !nameMovement.trim()) {
      return res.status(400).send({ error: 'El nombre del ingreso es requerido' });
    }

    if (!isPositiveAmount(amount)) {
      return res.status(400).send({ error: 'El monto debe ser mayor a 0' });
    }

    let updatedUser;

    await withTransaction(async (session) => {
      const updateUser = await withSession(User.findById(userId), session);

      if (!updateUser) throw new HttpError(404, 'User not found');

      ensureUserCurrency(updateUser);

      const stored = await convertOperationAmount(updateUser, amount, currency);

      updateUser.balances[stored.currency] = addAmount(
        updateUser.balances[stored.currency],
        stored.amount,
      );
      updateUser.weeklyIncome = addToWeekMap(
        updateUser.weeklyIncome,
        stored.currency,
        stored.amount,
      );
      updateUser.markModified('weeklyIncome');

      const newHistory = new History({
        user_id: userId,
        nameMovement: nameMovement.trim(),
        typeOperation: 'Income',
        money: stored.amount,
        currency: stored.currency,
      });

      await newHistory.save(sessionOptions(session));
      await updateUser.save(sessionOptions(session));
      updatedUser = updateUser;
    });

    const historiesIncome = await History.find({ user_id: userId, typeOperation: 'Income' })
      .sort({ createdAt: -1 })
      .limit(5);

    return res.status(200).json({
      message: 'Income updated successfully',
      status: 'true',
      ...incomeSummary(updatedUser, historiesIncome),
    });
  } catch (error) {
    if (error instanceof HttpError) {
      return res.status(error.status).send({ error: error.message });
    }

    console.error('Error updating income:', error);
    return res.status(500).send({ error: 'Error updating income' });
  }
});

// Totales semanales por moneda e historial de ingresos
router.get('/', async (req, res) => {
  try {
    const userId = req.userId;
    const user = await User.findById(userId);

    if (!user) return res.status(404).send({ error: 'User not found' });

    if (ensureUserCurrency(user)) await user.save();

    const history = await History.find({ user_id: userId, typeOperation: 'Income' })
      .sort({ createdAt: -1 })
      .limit(5);

    return res.status(200).json({
      ...incomeSummary(user, history),
      status: 'true',
    });
  } catch (error) {
    console.error('Error fetching income:', error);
    return res.status(500).send({ error: 'Error fetching income' });
  }
});

// Saldos por moneda del usuario
router.get('/total', async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).send({ error: 'User not found' });

    if (ensureUserCurrency(user)) await user.save();

    return res.status(200).json({ balances: normalizeBalances(user.balances), status: 'true' });
  } catch (error) {
    console.error('Error fetching total income:', error);
    return res.status(500).send({ error: 'Error fetching total income' });
  }
});

// Últimos 5 movimientos
router.get('/history/user/limit', async (req, res) => {
  try {
    const history = await History.find({ user_id: req.userId })
      .limit(5)
      .sort({ createdAt: -1 })
      .select('-__v -user_id -_id');

    return res.status(200).json(history);
  } catch (error) {
    console.error('Error fetching history:', error);
    return res.status(500).send({ error: 'Error fetching history' });
  }
});

/**
 * Suma un importe a la semana actual del mapa de la moneda indicada.
 * Devuelve el total acumulado del mes en esa moneda.
 */
export const saveWeekIncome = (user, money, currency = 'VES') => {
  const amount = round2(money);
  user.weeklyIncome = addToWeekMap(user.weeklyIncome, currency, amount);
  user.markModified('weeklyIncome');

  return weekTotals(user.weeklyIncome)[currency];
};

export default router;
