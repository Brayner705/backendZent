import express from 'express';
import { User } from '../models/user.js';
import { Spent } from '../models/spent.js';
import { Debts } from '../models/debts.js';
import { Loans } from '../models/loans.js';
import { Goals } from '../models/goal.js';
import { History } from '../models/history.js';
import { HistoryArchive } from '../models/historyArchive.js';
import { HttpError } from '../utils/httpError.js';
import { sessionOptions, withSession, withTransaction } from '../utils/transactions.js';
import { emptyBalances, emptyWeekMap } from '../utils/currency.js';

const router = express.Router();

// Datos básicos del perfil
router.get('/', async (req, res) => {
  try {
    const user = await User.findById(req.userId).select('username createdAt');

    if (!user) {
      return res.status(404).json({ error: 'Usuario no encontrado', status: 'false' });
    }

    return res.status(200).json({
      username: user.username,
      createdAt: user.createdAt,
    });
  } catch (error) {
    console.error('Error fetching profile:', error);
    return res.status(500).json({ error: 'Error fetching profile', status: 'false' });
  }
});

// Restablece la aplicación: borra los datos financieros del usuario y conserva la cuenta.
router.post('/reset', async (req, res) => {
  try {
    await withTransaction(async (session) => {
      const user = await withSession(User.findById(req.userId), session);

      if (!user) {
        throw new HttpError(404, 'Usuario no encontrado');
      }

      const filter = { user_id: req.userId };

      await withSession(Spent.deleteMany(filter), session);
      await withSession(Debts.deleteMany(filter), session);
      await withSession(Loans.deleteMany(filter), session);
      await withSession(Goals.deleteMany(filter), session);
      await withSession(History.deleteMany(filter), session);
      await withSession(HistoryArchive.deleteMany(filter), session);

      user.balances = emptyBalances();
      user.weeklyIncome = emptyWeekMap();
      user.totalMoney = 0;
      user.totalWeek1 = 0;
      user.totalWeek2 = 0;
      user.totalWeek3 = 0;
      user.totalWeek4 = 0;
      user.totalWeek5 = 0;
      user.totalMoneySaving = 0;
      user.totalMoneySpent = 0;
      user.totalMoneyDebt = 0;
      user.currencyVersion = 1;
      user.markModified('balances');
      user.markModified('weeklyIncome');

      await user.save(sessionOptions(session));
    });

    return res.status(200).json({
      message: 'Aplicación restablecida',
      status: 'ok',
    });
  } catch (error) {
    if (error instanceof HttpError) {
      return res.status(error.status).json({ error: error.message, status: 'false' });
    }

    console.error('Error resetting app data:', error);
    return res.status(500).json({ error: 'Error resetting app data', status: 'false' });
  }
});

export default router;
