import 'dotenv/config';
import mongoose from 'mongoose';
import { User } from '../models/user.js';
import { primaryCurrency } from '../utils/currency.js';
import { migrateUserToPrimaryCurrency } from '../utils/primaryCurrency.js';

/**
 * Consolida los datos del modelo multi-moneda anterior en la moneda principal
 * (VES o USD) de cada usuario. PEN se conserva separado.
 *
 * Es idempotente: usa `primaryCurrencyVersion` para no repetir la migración.
 *
 * Uso: npm run migrate:primary
 */
const main = async () => {
  if (!process.env.MONGO_URL) {
    throw new Error('MONGO_URL no está definida en las variables de entorno');
  }

  await mongoose.connect(process.env.MONGO_URL);
  console.log(`Base de datos: ${mongoose.connection.name}`);

  const users = await User.find({
    $or: [{ primaryCurrencyVersion: { $exists: false } }, { primaryCurrencyVersion: { $ne: 1 } }],
  }).select('_id preferredCurrency');

  for (const user of users) {
    const result = await migrateUserToPrimaryCurrency(user._id, primaryCurrency(user));
    console.log(`Usuario ${user._id}: moneda principal ${result.primaryCurrency}`);
  }

  console.log(`Usuarios migrados: ${users.length}`);
  await mongoose.disconnect();
  console.log('Migración de moneda principal completada.');
};

main().catch(async (error) => {
  console.error('Error migrando moneda principal:', error);
  await mongoose.disconnect();
  process.exit(1);
});
