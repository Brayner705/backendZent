import 'dotenv/config';
import mongoose from 'mongoose';
import { Debts } from '../models/debts.js';
import { Goals } from '../models/goal.js';
import { Loans } from '../models/loans.js';
import { History } from '../models/history.js';
import { HistoryArchive } from '../models/historyArchive.js';
import { DeviceToken } from '../models/deviceToken.js';
import { dropLegacyGlobalIndexes } from '../utils/indexes.js';

/**
 * Sincroniza los índices de la base de datos con los modelos.
 *
 * Importante: elimina el índice único global `nameDebts_1` / `nameGoal_1`
 * que impedía que dos usuarios distintos usaran el mismo nombre de deuda o
 * meta, y crea los índices compuestos por usuario.
 *
 * Uso: npm run migrate:indexes
 */
const main = async () => {
  if (!process.env.MONGO_URL) {
    throw new Error('MONGO_URL no está definida en las variables de entorno');
  }

  await mongoose.connect(process.env.MONGO_URL);
  console.log(`Base de datos: ${mongoose.connection.name}`);

  await dropLegacyGlobalIndexes();

  for (const model of [Debts, Goals, Loans, History, HistoryArchive, DeviceToken]) {
    await model.syncIndexes();
    const indexes = await model.collection.indexes();
    console.log(`- ${model.modelName}: ${indexes.map((index) => index.name).join(', ')}`);
  }

  await mongoose.disconnect();
  console.log('Índices sincronizados correctamente.');
};

main().catch(async (error) => {
  console.error('Error sincronizando índices:', error);
  await mongoose.disconnect();
  process.exit(1);
});
