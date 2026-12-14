import 'dotenv/config';
import mongoose from 'mongoose';
import { Loans } from '../models/loans.js';

/**
 * Reporte de solo lectura para detectar datos históricos inconsistentes:
 * nombres duplicados por usuario (los abonos buscan por nombre) y préstamos
 * con montos o porcentajes imposibles.
 *
 * Uso: npm run audit:loans
 */
const main = async () => {
  if (!process.env.MONGO_URL) {
    throw new Error('MONGO_URL no está definida en las variables de entorno');
  }

  await mongoose.connect(process.env.MONGO_URL);
  console.log(`Base de datos: ${mongoose.connection.name}`);

  const duplicates = await Loans.aggregate([
    {
      $group: {
        _id: { user_id: '$user_id', name: '$nameLoand' },
        count: { $sum: 1 },
      },
    },
    { $match: { count: { $gt: 1 } } },
    {
      $project: {
        _id: 0,
        user_id: '$_id.user_id',
        name: '$_id.name',
        count: 1,
      },
    },
  ]);

  const inconsistent = await Loans.aggregate([
    { $addFields: { remaining: { $subtract: ['$totalLoanded', '$totalPaid'] } } },
    {
      $match: {
        $expr: {
          $or: [
            { $gt: ['$totalPaid', '$totalLoanded'] },
            { $gt: ['$percentage', 100] },
            { $lt: ['$percentage', 0] },
            { $lte: ['$totalLoanded', 0] },
            { $lt: ['$remaining', 0] },
          ],
        },
      },
    },
    {
      $project: {
        _id: 1,
        user_id: 1,
        nameLoand: 1,
        totalLoanded: 1,
        totalPaid: 1,
        percentage: 1,
        remaining: 1,
        createAt: 1,
      },
    },
  ]);

  console.log(`Préstamos con nombre duplicado por usuario: ${duplicates.length}`);
  if (duplicates.length > 0) console.table(duplicates);

  console.log(`Préstamos con montos/porcentajes inconsistentes: ${inconsistent.length}`);
  if (inconsistent.length > 0) console.table(inconsistent);

  await mongoose.disconnect();
};

main().catch(async (error) => {
  console.error('Error auditando préstamos:', error);
  await mongoose.disconnect();
  process.exit(1);
});
