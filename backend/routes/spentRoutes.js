import expres from 'express';
import { Spent } from '../models/spent.js';
import { History } from '../models/history.js';
import { User } from '../models/user.js';
import {
  addAmount,
  isPositiveAmount,
  parseAmount,
  round2,
  subtractAmount,
} from '../utils/money.js';
import { HttpError } from '../utils/httpError.js';
import { sessionOptions, withSession, withTransaction } from '../utils/transactions.js';
import {
  addToWeekMap,
  ensureSpentCurrency,
  ensureUserCurrency,
  normalizeWeeks,
  parseCurrency,
  primaryCurrency,
  weekTotals,
} from '../utils/currency.js';
import { convertOperationAmount } from '../utils/primaryCurrency.js';

const router = expres.Router();

export const spentSummary = (spent, history) => {
  const weeks = normalizeWeeks(spent.weeklySpent);

  return { weeks, totals: weekTotals(weeks), history };
};

export const createSpentDoc = (userId) => ({
  user_id: userId,
  currencyVersion: 1,
});

// Registrar un gasto y actualizar el total gastado del mes
router.post('/', async (req, res) => {
  const userId = req.userId;
  const { nameSpent, amountSpent } = req.body;

  try {
    const amount = parseAmount(amountSpent);
    const currency = parseCurrency(req.body.currency);

    if (typeof nameSpent !== 'string' || !nameSpent.trim()) {
      return res.status(400).send({ error: 'El nombre del gasto es requerido' });
    }

    if (!isPositiveAmount(amount)) {
      return res.status(400).send({ error: 'El monto debe ser mayor a 0' });
    }

    let updatedSpent;

    await withTransaction(async (session) => {
      const user = await withSession(User.findById(userId), session);
      if (!user) throw new HttpError(404, 'User not found');

      ensureUserCurrency(user);

      const stored = await convertOperationAmount(user, amount, currency);

      user.balances[stored.currency] = subtractAmount(
        user.balances[stored.currency],
        stored.amount,
      );
      user.totalMoneySpent = addAmount(user.totalMoneySpent, stored.amount);

      let spent = await withSession(Spent.findOne({ user_id: userId }), session);

      if (!spent) {
        const [created] = await Spent.create([createSpentDoc(userId)], sessionOptions(session));
        spent = created;
      }

      ensureSpentCurrency(spent, primaryCurrency(user));
      await saveWeekSpent(spent, stored.amount, stored.currency, session);

      const newHistory = new History({
        user_id: userId,
        nameMovement: nameSpent.trim(),
        typeOperation: 'Spent',
        money: stored.amount,
        currency: stored.currency,
      });

      await newHistory.save(sessionOptions(session));
      await user.save(sessionOptions(session));
      updatedSpent = spent;
    });

    const history = await History.find({ user_id: userId, typeOperation: 'Spent' })
      .sort({ createdAt: -1 })
      .limit(5);

    return res.status(200).json({
      message: 'Spent history added successfully',
      status: 'true',
      ...spentSummary(updatedSpent, history),
    });
  } catch (error) {
    if (error instanceof HttpError) {
      return res.status(error.status).send({ error: error.message });
    }

    console.error('Error fetching spent:', error);
    return res.status(500).send({ error: 'Error fetching spent' });
  }
});

// Totales por moneda del usuario
router.get('/', async (req, res) => {
  try {
    const userId = req.userId;
    const user = await User.findById(userId);

    if (!user) return res.status(404).send({ error: 'User not found' });

    let spent = await Spent.findOne({ user_id: userId });

    if (!spent) {
      spent = await Spent.create(createSpentDoc(userId));
    } else if (ensureSpentCurrency(spent, primaryCurrency(user))) {
      await spent.save();
    }

    if (ensureUserCurrency(user)) await user.save();

    const history = await History.find({ user_id: userId, typeOperation: 'Spent' })
      .sort({ createdAt: -1 })
      .limit(5);

    return res.status(200).json({
      message: 'Spent fetched successfully',
      status: history.length > 0 ? 'true' : 'false',
      ...spentSummary(spent, history),
    });
  } catch (error) {
    console.error('Error fetching spent:', error);
    return res.status(500).send({ error: 'Error fetching spent' });
  }
});

export const saveWeekSpent = async (userSpent, money, currency = 'VES', session = null) => {
  const amount = round2(money);

  userSpent.weeklySpent = addToWeekMap(userSpent.weeklySpent, currency, amount);
  userSpent.markModified('weeklySpent');
  await userSpent.save(sessionOptions(session));

  return weekTotals(userSpent.weeklySpent)[currency];
};

export default router;
