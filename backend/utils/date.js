const CARACAS_TIMEZONE = 'America/Caracas';

/** Devuelve año, mes (1-12), día y día de la semana en hora de Venezuela. */
export const getCaracasDateParts = (date = new Date()) => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: CARACAS_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
  }).formatToParts(date);

  const get = (type) => parts.find((part) => part.type === type)?.value;

  return {
    year: Number(get('year')),
    month: Number(get('month')),
    day: Number(get('day')),
    weekday: get('weekday'),
  };
};

/** Días que tiene un mes (month 1-12). */
export const daysInMonth = (year, month) => new Date(Date.UTC(year, month, 0)).getUTCDate();

/**
 * Inicio del día actual en Venezuela, expresado como instante UTC.
 * Venezuela es UTC-4 todo el año (sin horario de verano).
 */
export const startOfCaracasDay = (date = new Date()) => {
  const { year, month, day } = getCaracasDateParts(date);
  return new Date(Date.UTC(year, month - 1, day, 4, 0, 0, 0));
};

export const isLastDayOfMonth = (year, month, day) => day === daysInMonth(year, month);

/**
 * Semana del mes (1-6) con inicio en domingo, calculada con la fecha de
 * Venezuela. Replica el comportamiento de `getWeekOfMonth` de date-fns pero
 * sin depender de la zona horaria del servidor.
 */
export const getWeekOfMonthCaracas = (date = new Date()) => {
  const { year, month, day } = getCaracasDateParts(date);
  const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();

  return Math.floor((day - 1 + firstWeekday) / 7) + 1;
};
