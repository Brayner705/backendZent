import { Debts } from '../models/debts.js';
import { Goals } from '../models/goal.js';

/**
 * Índices únicos globales de versiones anteriores. Hacían que el nombre de una
 * deuda o meta fuera único entre TODOS los usuarios; ahora son únicos por
 * usuario gracias a los índices compuestos `{ user_id, nombre }`.
 */
const LEGACY_GLOBAL_INDEXES = [
  { model: Goals, name: 'nameGoal_1' },
  { model: Debts, name: 'nameDebts_1' },
];

/**
 * Elimina (si existen) los índices únicos globales heredados. Es idempotente y
 * no falla si el índice ya no existe o si el usuario de la base no tiene
 * permisos para eliminarlo (en ese caso solo registra el aviso).
 */
export const dropLegacyGlobalIndexes = async () => {
  const dropped = [];

  for (const { model, name } of LEGACY_GLOBAL_INDEXES) {
    try {
      const indexes = await model.collection.indexes();

      if (!indexes.some((index) => index.name === name)) continue;

      await model.collection.dropIndex(name);
      console.log(`Índice global legado eliminado: ${model.collection.name}.${name}`);
      dropped.push(`${model.collection.name}.${name}`);
    } catch (error) {
      if (error?.code === 26 || error?.codeName === 'NamespaceNotFound') continue;

      console.warn(
        `No se pudo eliminar el índice legado ${model.collection.name}.${name}: ${error.message}`,
      );
    }
  }

  return dropped;
};
