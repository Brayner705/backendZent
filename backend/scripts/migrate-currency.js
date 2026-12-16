import 'dotenv/config';
import mongoose from 'mongoose';
import { User } from '../models/user.js';
import { Spent } from '../models/spent.js';
import { Debts } from '../models/debts.js';
import { Loans } from '../models/loans.js';
import { Goals } from '../models/goal.js';
import { History } from '../models/history.js';
import { HistoryArchive } from '../models/historyArchive.js';
import { ensureSpentCurrency, ensureUserCurrency, primaryCurrency } from '../utils/currency.js';

/**
 * Migra los datos antiguos al modelo multi-moneda:
 * - pasa `totalMoney` y `totalWeek1..5` a los mapas por moneda del usuario,
 * - asigna la moneda principal del usuario a deudas, préstamos, metas e historial
 *   que no tengan `currency`,
 * - migra las semanas de gastos.
 *
 * Es idempotente: usa `currencyVersion` y sólo toca documentos sin moneda.
 *
 * Uso: npm run migrate:currency
 */
const main = async () => {
  if (!process.env.MONGO_URL) {
    throw new Error('MONGO_URL no está definida en las variables de entorno');
  }

  await mongoose.connect(process.env.MONGO_URL);
  console.log(`Base de datos: ${mongoose.connection.name}`);

  const summary = {
    users: 0,
    spents: 0,
    debts: 0,
    loans: 0,
    goals: 0,
    history: 0,
    archive: 0,
  };

  const users = await User.find({});

  for (const user of users) {
    const primary = primaryCurrency(user);

    if (ensureUserCurrency(user)) {
      await user.save();
      summary.users += 1;
    }

    const filter = {
      user_id: user._id,
      $or: [{ currency: { $exists: false } }, { currency: null }],
    };
    const update = { $set: { currency: primary } };

    const [debts, loans, goals, history, archive] = await Promise.all([
      Debts.updateMany(filter, update),
      Loans.updateMany(filter, update),
      Goals.updateMany(filter, update),
      History.updateMany(filter, update),
      HistoryArchive.updateMany(filter, update),
    ]);

    summary.debts += debts.modifiedCount;
    summary.loans += loans.modifiedCount;
    summary.goals += goals.modifiedCount;
    summary.history += history.modifiedCount;
    summary.archive += archive.modifiedCount;
  }

  const spents = await Spent.find({
    $or: [{ currencyVersion: { $exists: false } }, { currencyVersion: { $ne: 1 } }],
  });

  for (const spent of spents) {
    const owner = await User.findById(spent.user_id).select('preferredCurrency').lean();
    ensureSpentCurrency(spent, primaryCurrency(owner));
    await spent.save();
    summary.spents += 1;
  }

  console.log('Resumen de migración:', summary);
  await mongoose.disconnect();
  console.log('Migración de moneda completada.');
};

main().catch(async (error) => {
  console.error('Error migrando moneda:', error);
  await mongoose.disconnect();
  process.exit(1);
});
