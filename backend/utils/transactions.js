import mongoose from 'mongoose';

/** Opciones para `save`/`create` según haya sesión de transacción o no. */
export const sessionOptions = (session) => (session ? { session } : {});

/** Aplica la sesión a una query solo si existe. */
export const withSession = (query, session) => (session ? query.session(session) : query);

const isTransactionUnsupported = (error) => {
  const message = error?.message ?? '';

  return (
    error?.code === 20 ||
    error?.codeName === 'IllegalOperation' ||
    /Transaction numbers are only allowed on a replica set member or mongos/i.test(message) ||
    /transactions are not supported/i.test(message)
  );
};

/**
 * Ejecuta `work(session)` en una transacción de MongoDB.
 *
 * Si el servidor no soporta transacciones (por ejemplo un mongod local sin
 * replica set), vuelve a ejecutar el trabajo sin sesión. Solo se reintenta en
 * ese caso; un fallo real de la transacción se propaga y la transacción se
 * aborta, por lo que no quedan escrituras parciales.
 */
export const withTransaction = async (work) => {
  const session = await mongoose.startSession();

  try {
    let result;

    await session.withTransaction(async () => {
      result = await work(session);
    });

    return result;
  } catch (error) {
    if (isTransactionUnsupported(error)) {
      return work(null);
    }

    throw error;
  } finally {
    await session.endSession();
  }
};
