import expres from 'express';
import { Spent } from '../models/spent.js';
import { History } from '../models/history.js';
import { User } from '../models/user.js';
import { getWeekOfMonthCaracas } from '../utils/date.js';
import {
  addAmount,
  isPositiveAmount,
  parseAmount,
  round2,
  subtractAmount,
} from '../utils/money.js';
import { HttpError } from '../utils/httpError.js';
import { sessionOptions, withSession, withTransaction } from '../utils/transactions.js';

const router = expres.Router();

// Registrar un gasto y actualizar el total gastado del mes
router.post('/', async (req, res) => {
  const userId = req.userId;
  const { nameSpent, amountSpent } = req.body;

  const amount = parseAmount(amountSpent);

  if (typeof nameSpent !== 'string' || !nameSpent.trim()) {
    return res.status(400).send({ error: 'El nombre del gasto es requerido' });
  }

  if (!isPositiveAmount(amount)) {
    return res.status(400).send({ error: 'El monto debe ser mayor a 0' });
  }

  try {
    const summary = await withTransaction(async (session) => {
      const user = await withSession(User.findById(userId), session);
      if (!user) throw new HttpError(404, 'User not found');

      user.totalMoney = subtractAmount(user.totalMoney, amount);
      user.totalMoneySpent = addAmount(user.totalMoneySpent, amount);

      let spent = await withSession(Spent.findOne({ user_id: userId }), session);

      if (!spent) {
        const [created] = await Spent.create(
          [
            {
              user_id: userId,
              totalWeek1Spent: 0,
              totalWeek2Spent: 0,
              totalWeek3Spent: 0,
              totalWeek4Spent: 0,
              totalWeek5Spent: 0,
            },
          ],
          sessionOptions(session),
        );
        spent = created;
      }

      const totalSpent = await saveWeekSpent(spent, amount, session);

      const newHistory = new History({
        user_id: userId,
        nameMovement: nameSpent.trim(),
        typeOperation: 'Spent',
        money: amount,
      });

      await newHistory.save(sessionOptions(session));
      await user.save(sessionOptions(session));

      return {
        totalSpent,
        week1: spent.totalWeek1Spent,
        week2: spent.totalWeek2Spent,
        week3: spent.totalWeek3Spent,
        week4: spent.totalWeek4Spent,
        week5: spent.totalWeek5Spent,
      };
    });

    const history = await History.find({ user_id: userId, typeOperation: 'Spent' })
      .sort({ createdAt: -1 })
      .limit(5);

    return res.status(200).json({
      message: 'Spent history added successfully',
      status: 'true',
      history,
      ...summary,
    });
  } catch (error) {
    if (error instanceof HttpError) {
      return res.status(error.status).send({ error: error.message });
    }

    console.error('Error fetching spent:', error);
    return res.status(500).send({ error: 'Error fetching spent' });
  }
});

// Total gastado del usuario
router.get('/', async (req, res) => {
  try {
    const userId = req.userId;
    const spent = await Spent.findOne({ user_id: userId });
    const user = await User.findById(userId).select('totalMoney');

    if (!user) return res.status(404).send({ error: 'User not found' });
    if (!spent) return res.status(404).send({ error: 'User not found' });

    const totalSpent = round2(
      spent.totalWeek1Spent +
        spent.totalWeek2Spent +
        spent.totalWeek3Spent +
        spent.totalWeek4Spent +
        spent.totalWeek5Spent,
    );

    const history = await History.find({ user_id: userId, typeOperation: 'Spent' })
      .sort({ createdAt: -1 })
      .limit(5);

    // Ya no se reinician los acumulados aquí: eso lo hace la tarea mensual.
    return res.status(200).json({
      message: 'Spent fetched successfully',
      status: history.length > 0 ? 'true' : 'false',
      totalSpent,
      history,
      week1: spent.totalWeek1Spent,
      week2: spent.totalWeek2Spent,
      week3: spent.totalWeek3Spent,
      week4: spent.totalWeek4Spent,
      week5: spent.totalWeek5Spent,
    });
  } catch (error) {
    console.error('Error fetching spent:', error);
    return res.status(500).send({ error: 'Error fetching spent' });
  }
});

export const saveWeekSpent = async (userSpent, money, session = null) => {
  const amount = round2(money);

  switch (getWeekOfMonthCaracas()) {
    case 1:
      userSpent.totalWeek1Spent = addAmount(userSpent.totalWeek1Spent, amount);
      break;
    case 2:
      userSpent.totalWeek2Spent = addAmount(userSpent.totalWeek2Spent, amount);
      break;
    case 3:
      userSpent.totalWeek3Spent = addAmount(userSpent.totalWeek3Spent, amount);
      break;
    case 4:
      userSpent.totalWeek4Spent = addAmount(userSpent.totalWeek4Spent, amount);
      break;
    default:
      userSpent.totalWeek5Spent = addAmount(userSpent.totalWeek5Spent, amount);
      break;
  }

  await userSpent.save(sessionOptions(session));

  return round2(
    userSpent.totalWeek1Spent +
      userSpent.totalWeek2Spent +
      userSpent.totalWeek3Spent +
      userSpent.totalWeek4Spent +
      userSpent.totalWeek5Spent,
  );
};

export default router;
