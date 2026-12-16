import { History } from '../models/history.js';
import { HistoryArchive } from '../models/historyArchive.js';

const BATCH_SIZE = 200;
const MAX_BATCHES = 10;

const isDuplicateKeyError = (error) =>
  error?.code === 11000 ||
  (Array.isArray(error?.writeErrors) &&
    error.writeErrors.length > 0 &&
    error.writeErrors.every((writeError) => writeError.code === 11000));

/**
 * Archiva en `historyarchives` los movimientos con más de `days` días y solo
 * después los elimina de la colección activa. Nunca borra sin respaldo.
 *
 * Es idempotente: si una ejecución se corta después de insertar el archivo
 * pero antes de borrar, la siguiente ignora los duplicados y termina el borrado.
 */
export const archiveOldHistories = async ({ days = 7 } = {}) => {
  const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  let archived = 0;
  let deleted = 0;
  let batches = 0;

  while (batches < MAX_BATCHES) {
    const batch = await History.find({ createdAt: { $lt: cutoff } })
      .sort({ createdAt: 1 })
      .limit(BATCH_SIZE)
      .lean();

    if (batch.length === 0) break;

    const archivedAt = new Date();
    const documents = batch.map(({ _id, __v, ...history }) => ({
      originalId: _id,
      user_id: history.user_id,
      nameMovement: history.nameMovement,
      typeOperation: history.typeOperation,
      money: history.money,
      currency: history.currency || 'VES',
      createdAt: history.createdAt,
      archivedAt,
    }));

    try {
      await HistoryArchive.insertMany(documents, { ordered: false });
    } catch (error) {
      if (!isDuplicateKeyError(error)) throw error;
    }

    const ids = batch.map((history) => history._id);
    const result = await History.deleteMany({ _id: { $in: ids } });

    archived += documents.length;
    deleted += result.deletedCount;
    batches += 1;
  }

  return { archived, deleted, cutoff, batches };
};
