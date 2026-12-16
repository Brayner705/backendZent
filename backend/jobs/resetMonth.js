import { User } from '../models/user.js';
import { Spent } from '../models/spent.js';
import { emptyWeekMap } from '../utils/currency.js';

/**
 * Reinicia los acumulados semanales (por moneda) al empezar el mes.
 * No toca los saldos, solo los contadores del período.
 */
export const resetMonthValues = async () => {
  const legacyWeeks = {
    totalWeek1: 0,
    totalWeek2: 0,
    totalWeek3: 0,
    totalWeek4: 0,
    totalWeek5: 0,
  };

  const legacySpentWeeks = {
    totalWeek1Spent: 0,
    totalWeek2Spent: 0,
    totalWeek3Spent: 0,
    totalWeek4Spent: 0,
    totalWeek5Spent: 0,
  };

  const [users, spents] = await Promise.all([
    User.updateMany({}, { $set: { ...legacyWeeks, weeklyIncome: emptyWeekMap() } }),
    Spent.updateMany({}, { $set: { ...legacySpentWeeks, weeklySpent: emptyWeekMap() } }),
  ]);

  return { users: users.modifiedCount, spents: spents.modifiedCount };
};
