import { User } from '../models/user.js';
import { Spent } from '../models/spent.js';

/**
 * Reinicia los acumulados semanales al empezar el mes.
 * No toca el saldo (`totalMoney`), solo los contadores del período.
 */
export const resetMonthValues = async () => {
  const weeks = {
    totalWeek1: 0,
    totalWeek2: 0,
    totalWeek3: 0,
    totalWeek4: 0,
    totalWeek5: 0,
  };

  const spentWeeks = {
    totalWeek1Spent: 0,
    totalWeek2Spent: 0,
    totalWeek3Spent: 0,
    totalWeek4Spent: 0,
    totalWeek5Spent: 0,
  };

  const [users, spents] = await Promise.all([
    User.updateMany({}, { $set: weeks }),
    Spent.updateMany({}, { $set: spentWeeks }),
  ]);

  return { users: users.modifiedCount, spents: spents.modifiedCount };
};
