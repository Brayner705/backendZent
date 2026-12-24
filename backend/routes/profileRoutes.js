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
import {
  emptyBalances,
  emptyWeekMap,
  parsePrimaryCurrency,
  primaryCurrency,
} from '../utils/currency.js';
import { migrateUserToPrimaryCurrency } from '../utils/primaryCurrency.js';
import { ensureBalanceSettings, normalizeBalanceSettings } from '../utils/balanceSettings.js';

const router = express.Router();

// Datos básicos del perfil
router.get('/', async (req, res) => {
  try {
    const user = await User.findById(req.userId).select(
      'username createdAt balanceSettings preferredCurrency',
    );

    if (!user) {
      return res.status(404).json({ error: 'Usuario no encontrado', status: 'false' });
    }

    if (ensureBalanceSettings(user)) await user.save();

    return res.status(200).json({
      username: user.username,
      createdAt: user.createdAt,
      balanceSettings: normalizeBalanceSettings(user.balanceSettings),
      preferredCurrency: primaryCurrency(user),
    });
  } catch (error) {
    console.error('Error fetching profile:', error);
    return res.status(500).json({ error: 'Error fetching profile', status: 'false' });
  }
});

// Cambia la moneda principal (VES/USD) y consolida todo el dinero a esa moneda
router.put('/primary-currency', async (req, res) => {
  let currency;
  try {
    currency = parsePrimaryCurrency(req.body?.currency);
  } catch (error) {
    if (error instanceof HttpError) {
      return res.status(error.status).json({ error: error.message, status: 'false' });
    }
    throw error;
  }

  try {
    const result = await migrateUserToPrimaryCurrency(req.userId, currency);

    return res.status(200).json({
      message: 'Moneda principal actualizada',
      primaryCurrency: result.primaryCurrency,
      preferredCurrency: result.primaryCurrency,
    });
  } catch (error) {
    if (error instanceof HttpError) {
      return res.status(error.status).json({ error: error.message, status: 'false' });
    }

    console.error('Error updating primary currency:', error);
    return res.status(500).json({ error: 'Error updating primary currency', status: 'false' });
  }
});

// Activa o desactiva si deudas, préstamos y ahorros afectan al saldo
router.put('/balance-settings', async (req, res) => {
  const body = req.body ?? {};
  const keys = ['debts', 'loans', 'savings'];
  const provided = keys.filter((key) => body[key] !== undefined);

  if (provided.length === 0) {
    return res
      .status(400)
      .json({ error: 'Debes indicar al menos una preferencia de saldo', status: 'false' });
  }

  for (const key of provided) {
    if (typeof body[key] !== 'boolean') {
      return res
        .status(400)
        .json({ error: `La preferencia "${key}" debe ser verdadera o falsa`, status: 'false' });
    }
  }

  try {
    const user = await User.findById(req.userId);

    if (!user) {
      return res.status(404).json({ error: 'Usuario no encontrado', status: 'false' });
    }

    const next = normalizeBalanceSettings(user.balanceSettings);
    for (const key of keys) {
      if (typeof body[key] === 'boolean') next[key] = body[key];
    }

    user.balanceSettings = next;
    user.markModified('balanceSettings');
    await user.save();

    return res.status(200).json({
      message: 'Preferencias de saldo actualizadas',
      balanceSettings: next,
    });
  } catch (error) {
    console.error('Error updating balance settings:', error);
    return res.status(500).json({ error: 'Error updating balance settings', status: 'false' });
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
      user.primaryCurrencyVersion = 1;
      user.preferredCurrency = 'VES';
      user.balanceSettings = normalizeBalanceSettings(null);
      user.markModified('balances');
      user.markModified('weeklyIncome');
      user.markModified('balanceSettings');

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
