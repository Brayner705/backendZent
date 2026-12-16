import { applyDebtInterest } from './updateInterestDebt.js';
import { resetMonthValues } from './resetMonth.js';
import { archiveOldHistories } from './archiveHistories.js';
import { getCaracasDateParts, isLastDayOfMonth } from '../utils/date.js';

/**
 * Única tarea diaria que se invoca desde Vercel Cron.
 * Según la fecha en Venezuela ejecuta:
 * - día 1: reinicio de acumulados semanales,
 * - día 15 y último día del mes: intereses de deudas,
 * - lunes: archivado del historial de más de 7 días.
 *
 * `force` está pensado para el script manual local y pruebas.
 */
export const runDailyTasks = async ({ force = false } = {}) => {
  const date = getCaracasDateParts();
  const tasks = {};

  if (force || date.day === 1) {
    tasks.resetMonth = await resetMonthValues();
  }

  if (force || date.day === 15 || isLastDayOfMonth(date.year, date.month, date.day)) {
    tasks.interest = await applyDebtInterest();
  }

  if (force || date.weekday === 'Mon') {
    tasks.archive = await archiveOldHistories();
  }

  return { date, tasks };
};
