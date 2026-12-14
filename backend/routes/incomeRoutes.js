import express from 'express';
import { User } from '../models/user.js';
import { History } from '../models/history.js';
import { getWeekOfMonthCaracas } from '../utils/date.js';
import { addAmount, isPositiveAmount, parseAmount, round2 } from '../utils/money.js';
import { HttpError } from '../utils/httpError.js';
import { sessionOptions, withSession, withTransaction } from '../utils/transactions.js';

const router = express.Router();

// Registrar un ingreso
router.put('/', async (req, res) => {
  const userId = req.userId;
  const { nameMovement, money } = req.body;

  const amount = parseAmount(money);

  if (typeof nameMovement !== 'string' || !nameMovement.trim()) {
    return res.status(400).send({ error: 'El nombre del ingreso es requerido' });
  }

  if (!isPositiveAmount(amount)) {
    return res.status(400).send({ error: 'El monto debe ser mayor a 0' });
  }

  try {
    const summary = await withTransaction(async (session) => {
      const updateUser = await withSession(User.findById(userId), session);

      if (!updateUser) throw new HttpError(404, 'User not found');

      updateUser.totalMoney = addAmount(updateUser.totalMoney, amount);
      const totalIncome = saveWeekIncome(updateUser, amount);

      const newHistory = new History({
        user_id: userId,
        nameMovement: nameMovement.trim(),
        typeOperation: 'Income',
        money: amount,
      });

      await newHistory.save(sessionOptions(session));
      await updateUser.save(sessionOptions(session));

      return {
        week1: updateUser.totalWeek1,
        week2: updateUser.totalWeek2,
        week3: updateUser.totalWeek3,
        week4: updateUser.totalWeek4,
        week5: updateUser.totalWeek5,
        totalIncome,
      };
    });

    const historiesIncome = await History.find({ user_id: userId, typeOperation: 'Income' })
      .sort({ createdAt: -1 })
      .limit(5);

    return res.status(200).json({
      message: 'Income updated successfully',
      status: 'true',
      user: { ...summary, historiesIncome },
    });
  } catch (error) {
    if (error instanceof HttpError) {
      return res.status(error.status).send({ error: error.message });
    }

    console.error('Error updating income:', error);
    return res.status(500).send({ error: 'Error updating income' });
  }
});

// Totales semanales e historial de ingresos
router.get('/', async (req, res) => {
  try {
    const userId = req.userId;
    const user = await User.findById(userId);

    if (!user) return res.status(404).send({ error: 'User not found' });

    const history = await History.find({ user_id: userId, typeOperation: 'Income' })
      .sort({ createdAt: -1 })
      .limit(5);

    const totalIncome =
      user.totalWeek1 + user.totalWeek2 + user.totalWeek3 + user.totalWeek4 + user.totalWeek5;

    return res.status(200).json({
      week1: user.totalWeek1,
      week2: user.totalWeek2,
      week3: user.totalWeek3,
      week4: user.totalWeek4,
      week5: user.totalWeek5,
      totalIncome,
      history,
      status: 'true',
    });
  } catch (error) {
    console.error('Error fetching income:', error);
    return res.status(500).send({ error: 'Error fetching income' });
  }
});

// Total disponible del usuario
router.get('/total', async (req, res) => {
  try {
    const user = await User.findById(req.userId).select('totalMoney');
    if (!user) return res.status(404).send({ error: 'User not found' });

    return res.status(200).json({ totalMoney: user.totalMoney, status: 'true' });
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

export const saveWeekIncome = (user, money) => {
  const amount = round2(money);

  switch (getWeekOfMonthCaracas()) {
    case 1:
      user.totalWeek1 = addAmount(user.totalWeek1, amount);
      break;
    case 2:
      user.totalWeek2 = addAmount(user.totalWeek2, amount);
      break;
    case 3:
      user.totalWeek3 = addAmount(user.totalWeek3, amount);
      break;
    case 4:
      user.totalWeek4 = addAmount(user.totalWeek4, amount);
      break;
    default:
      user.totalWeek5 = addAmount(user.totalWeek5, amount);
      break;
  }

  return round2(
    user.totalWeek1 + user.totalWeek2 + user.totalWeek3 + user.totalWeek4 + user.totalWeek5,
  );
};

export default router;
