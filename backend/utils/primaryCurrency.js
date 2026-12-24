import { Debts } from '../models/debts.js';
import { Goals } from '../models/goal.js';
import { History } from '../models/history.js';
import { HistoryArchive } from '../models/historyArchive.js';
import { Loans } from '../models/loans.js';
import { Spent } from '../models/spent.js';
import { User } from '../models/user.js';
import { getBcvRate } from '../services/exchangeRate.js';
import { HttpError } from './httpError.js';
import { addAmount, percentage, round2 } from './money.js';
import {
  emptyWeeks,
  ensureSpentCurrency,
  ensureUserCurrency,
  isConvertibleCurrency,
  normalizeBalances,
  normalizePrimaryCurrency,
  normalizeWeeks,
  primaryCurrency,
} from './currency.js';
import { sessionOptions, withSession, withTransaction } from './transactions.js';

const otherPrimary = (currency) => (currency === 'VES' ? 'USD' : 'VES');

const convertValue = (amount, from, to, bcv) => {
  const value = round2(Number(amount) || 0);
  if (value === 0 || from === to) return value;
  return convertAmount(value, from, to, bcv);
};

/** Convierte un importe entre bolívares y dólares con la tasa BCV indicada. */
export const convertAmount = (amount, from, to, bcv) => {
  const value = round2(Number(amount) || 0);

  if (from === to) return value;

  if (!isConvertibleCurrency(from) || !isConvertibleCurrency(to)) {
    throw new HttpError(400, `No se puede convertir de ${from} a ${to}`);
  }

  const rate = Number(bcv);
  if (!Number.isFinite(rate) || rate <= 0) {
    throw new HttpError(503, 'No se pudo obtener la tasa BCV del día');
  }

  return from === 'USD' ? round2(value * rate) : round2(value / rate);
};

/**
 * Convierte el importe de una operación a la moneda principal del usuario.
 * PEN no tiene tasa disponible y se conserva en su moneda separada.
 */
export const convertOperationAmount = async (user, amount, currency) => {
  const primary = primaryCurrency(user);
  const value = round2(amount);

  if (!isConvertibleCurrency(currency) || currency === primary) {
    return { amount: value, currency };
  }

  let bcv;
  try {
    bcv = await getBcvRate();
  } catch {
    throw new HttpError(503, 'No se pudo obtener la tasa BCV del día para convertir la moneda');
  }

  return { amount: convertAmount(value, currency, primary, bcv), currency: primary };
};

const hasNonZeroValue = (value) => Math.abs(Number(value) || 0) > 0;
const hasWeeksValue = (weeks, currency) =>
  Array.isArray(weeks?.[currency]) && weeks[currency].some((value) => hasNonZeroValue(value));

const consolidateBalances = (balances, target, bcv) => {
  const source = normalizeBalances(balances);
  const other = otherPrimary(target);

  return {
    ...source,
    [target]: addAmount(source[target], convertValue(source[other], other, target, bcv)),
    [other]: 0,
  };
};

const consolidateWeeks = (weeks, target, bcv) => {
  const source = normalizeWeeks(weeks);
  const other = otherPrimary(target);
  const result = normalizeWeeks(weeks);

  result[target] = source[target].map((value, index) =>
    addAmount(value, convertValue(source[other][index], other, target, bcv)),
  );
  result[other] = emptyWeeks();

  return result;
};

const currencyFilter = (currency) =>
  currency === 'VES'
    ? { $or: [{ currency: 'VES' }, { currency: { $exists: false } }, { currency: null }] }
    : { currency };

const bulkUpdate = async (Model, operations, session) => {
  if (operations.length === 0) return;
  await Model.bulkWrite(operations, session ? { session } : {});
};

const convertGoals = (goals, target, bcv) => {
  const operations = [];

  for (const goal of goals) {
    const current = goal.currency || 'VES';
    if (!isConvertibleCurrency(current) || current === target) continue;

    const totalGoal = convertValue(goal.totalGoal, current, target, bcv);
    const totalSaved = convertValue(goal.totalSaved, current, target, bcv);

    operations.push({
      updateOne: {
        filter: { _id: goal._id },
        update: {
          $set: {
            currency: target,
            totalGoal,
            totalSaved,
            percentage: percentage(totalSaved, totalGoal),
          },
        },
      },
    });
  }

  return operations;
};

const convertDebts = (debts, target, bcv) => {
  const operations = [];

  for (const debt of debts) {
    const current = debt.currency || 'VES';
    if (!isConvertibleCurrency(current) || current === target) continue;

    operations.push({
      updateOne: {
        filter: { _id: debt._id },
        update: {
          $set: {
            currency: target,
            totalDebt: convertValue(debt.totalDebt, current, target, bcv),
            totalPaid: convertValue(debt.totalPaid, current, target, bcv),
            saveDebtTotal: convertValue(debt.saveDebtTotal, current, target, bcv),
          },
        },
      },
    });
  }

  return operations;
};

const convertLoans = (loans, target, bcv) => {
  const operations = [];

  for (const loan of loans) {
    const current = loan.currency || 'VES';
    if (!isConvertibleCurrency(current) || current === target) continue;

    operations.push({
      updateOne: {
        filter: { _id: loan._id },
        update: {
          $set: {
            currency: target,
            totalLoanded: convertValue(loan.totalLoanded, current, target, bcv),
            totalPaid: convertValue(loan.totalPaid, current, target, bcv),
          },
        },
      },
    });
  }

  return operations;
};

const convertHistory = (entries, target, bcv) => {
  const operations = [];

  for (const entry of entries) {
    const current = entry.currency || 'VES';
    if (!isConvertibleCurrency(current) || current === target) continue;

    operations.push({
      updateOne: {
        filter: { _id: entry._id },
        update: {
          $set: {
            currency: target,
            money: convertValue(entry.money, current, target, bcv),
          },
        },
      },
    });
  }

  return operations;
};

/**
 * Consolida todo el dinero del usuario en una moneda principal (VES o USD).
 * Los registros en PEN se dejan intactos porque no tienen tasa en el backend.
 * También se usa para limpiar datos del modelo multi-moneda anterior.
 */
export const migrateUserToPrimaryCurrency = async (userId, targetInput = null) => {
  const snapshot = await User.findById(userId).lean();

  if (!snapshot) throw new HttpError(404, 'Usuario no encontrado');

  const target = targetInput
    ? normalizePrimaryCurrency(targetInput)
    : normalizePrimaryCurrency(snapshot.preferredCurrency);
  const other = otherPrimary(target);

  const [spent, goalsCount, debtsCount, loansCount, historyCount, archiveCount] = await Promise.all(
    [
      Spent.findOne({ user_id: userId }).lean(),
      Goals.countDocuments({ user_id: userId, ...currencyFilter(other) }),
      Debts.countDocuments({ user_id: userId, ...currencyFilter(other) }),
      Loans.countDocuments({ user_id: userId, ...currencyFilter(other) }),
      History.countDocuments({ user_id: userId, ...currencyFilter(other) }),
      HistoryArchive.countDocuments({ user_id: userId, ...currencyFilter(other) }),
    ],
  );

  const needsRate =
    hasNonZeroValue(snapshot.balances?.[other]) ||
    hasWeeksValue(snapshot.weeklyIncome, other) ||
    hasWeeksValue(spent?.weeklySpent, other) ||
    goalsCount + debtsCount + loansCount + historyCount + archiveCount > 0;

  let bcv = null;
  if (needsRate) {
    try {
      bcv = await getBcvRate();
    } catch {
      throw new HttpError(
        503,
        'No se pudo obtener la tasa BCV del día para convertir la moneda principal',
      );
    }
  }

  await withTransaction(async (session) => {
    const user = await withSession(User.findById(userId), session);
    if (!user) throw new HttpError(404, 'Usuario no encontrado');

    ensureUserCurrency(user);

    const spentDoc = await withSession(Spent.findOne({ user_id: userId }), session);
    const goals = await withSession(Goals.find({ user_id: userId }), session);
    const debts = await withSession(Debts.find({ user_id: userId }), session);
    const loans = await withSession(Loans.find({ user_id: userId }), session);
    const histories = await withSession(History.find({ user_id: userId }), session);
    const archives = await withSession(HistoryArchive.find({ user_id: userId }), session);

    await bulkUpdate(Goals, convertGoals(goals, target, bcv), session);
    await bulkUpdate(Debts, convertDebts(debts, target, bcv), session);
    await bulkUpdate(Loans, convertLoans(loans, target, bcv), session);
    await bulkUpdate(History, convertHistory(histories, target, bcv), session);
    await bulkUpdate(HistoryArchive, convertHistory(archives, target, bcv), session);

    user.balances = consolidateBalances(user.balances, target, bcv);
    user.weeklyIncome = consolidateWeeks(user.weeklyIncome, target, bcv);
    user.preferredCurrency = target;
    user.primaryCurrencyVersion = 1;
    user.markModified('balances');
    user.markModified('weeklyIncome');
    await user.save(sessionOptions(session));

    if (spentDoc) {
      ensureSpentCurrency(spentDoc, target);
      spentDoc.weeklySpent = consolidateWeeks(spentDoc.weeklySpent, target, bcv);
      spentDoc.markModified('weeklySpent');
      await spentDoc.save(sessionOptions(session));
    }
  });

  return { primaryCurrency: target };
};

const migratedUsers = new Set();

/**
 * Migración perezosa: antes de atender rutas protegidas consolida los datos
 * del modelo multi-moneda anterior en la moneda principal del usuario.
 */
export const ensurePrimaryCurrencyReady = async (req, res, next) => {
  try {
    if (!req.userId || migratedUsers.has(req.userId)) return next();

    const user = await User.findById(req.userId).select('preferredCurrency primaryCurrencyVersion');

    if (!user) {
      return res.status(404).json({ error: 'Usuario no encontrado', status: 'false' });
    }

    if (user.primaryCurrencyVersion !== 1) {
      await migrateUserToPrimaryCurrency(req.userId, primaryCurrency(user));
    }

    migratedUsers.add(req.userId);
    return next();
  } catch (error) {
    if (error instanceof HttpError) {
      return res.status(error.status).json({ error: error.message, status: 'false' });
    }

    return next(error);
  }
};
