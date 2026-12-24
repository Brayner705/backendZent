import { HttpError } from './httpError.js';
import { addAmount, round2 } from './money.js';
import { getWeekOfMonthCaracas } from './date.js';

export const CURRENCIES = ['VES', 'USD', 'PEN'];
export const PRIMARY_CURRENCIES = ['VES', 'USD'];
export const DEFAULT_CURRENCY = 'VES';

const ALIASES = {
  VES: 'VES',
  BS: 'VES',
  'BS.': 'VES',
  BSF: 'VES',
  BOLIVARES: 'VES',
  BOLÍVARES: 'VES',
  USD: 'USD',
  $: 'USD',
  US$: 'USD',
  DOLAR: 'USD',
  DÓLAR: 'USD',
  DOLARES: 'USD',
  PEN: 'PEN',
  'S/': 'PEN',
  SOLES: 'PEN',
  SOL: 'PEN',
};

export const normalizeCurrency = (value, fallback = DEFAULT_CURRENCY) => {
  if (typeof value !== 'string') return fallback;

  const code = ALIASES[value.trim().toUpperCase()] ?? null;
  return code ?? fallback;
};

export const parseCurrency = (value, fallback = DEFAULT_CURRENCY) => {
  if (value === undefined || value === null || value === '') return fallback;

  const code = normalizeCurrency(value, null);
  if (!code) throw new HttpError(400, 'Moneda no válida');

  return code;
};

/** Las monedas principales consolidadas son solo bolívares y dólares. */
export const isPrimaryCurrency = (currency) => currency === 'VES' || currency === 'USD';

export const normalizePrimaryCurrency = (value, fallback = DEFAULT_CURRENCY) => {
  const code = normalizeCurrency(value, fallback);
  return isPrimaryCurrency(code) ? code : 'VES';
};

export const parsePrimaryCurrency = (value) => {
  if (value === undefined || value === null || value === '') {
    throw new HttpError(400, 'La moneda principal es requerida');
  }

  const code = parseCurrency(value);
  if (!isPrimaryCurrency(code)) {
    throw new HttpError(400, 'La moneda principal debe ser VES o USD');
  }
  return code;
};

/** PEN no tiene tasa en el backend y se mantiene como moneda separada. */
export const isConvertibleCurrency = (currency) => isPrimaryCurrency(currency);

export const emptyWeeks = () => [0, 0, 0, 0, 0];

export const emptyWeekMap = () => ({
  VES: emptyWeeks(),
  USD: emptyWeeks(),
  PEN: emptyWeeks(),
});

export const emptyBalances = () => ({ VES: 0, USD: 0, PEN: 0 });

export const normalizeWeeks = (weeks) => {
  const result = emptyWeekMap();

  for (const currency of CURRENCIES) {
    const values = Array.isArray(weeks?.[currency]) ? weeks[currency] : [];
    result[currency] = Array.from({ length: 5 }, (_, index) => round2(Number(values[index]) || 0));
  }

  return result;
};

export const weekTotals = (weeks) => {
  const normalized = normalizeWeeks(weeks);
  const totals = {};

  for (const currency of CURRENCIES) {
    totals[currency] = round2(normalized[currency].reduce((sum, value) => sum + value, 0));
  }

  return totals;
};

export const normalizeBalances = (balances) => {
  const result = emptyBalances();

  for (const currency of CURRENCIES) {
    result[currency] = round2(Number(balances?.[currency]) || 0);
  }

  return result;
};

export const currentWeekIndex = () => Math.min(4, Math.max(0, getWeekOfMonthCaracas() - 1));

/** Suma un importe a la semana actual del mapa de semanas de una moneda. */
export const addToWeekMap = (map, currency, amount) => {
  const weeks = normalizeWeeks(map);
  const index = currentWeekIndex();

  weeks[currency][index] = addAmount(weeks[currency][index], amount);

  return weeks;
};

export const primaryCurrency = (user) =>
  normalizePrimaryCurrency(user?.preferredCurrency, DEFAULT_CURRENCY);

/**
 * Migración perezosa de usuarios antiguos:
 * - mueve `totalMoney` al saldo de su moneda principal,
 * - mueve `totalWeek1..5` al mapa de semanas de su moneda principal,
 * - marca `currencyVersion = 1` para no repetirlo.
 */
export const ensureUserCurrency = (user) => {
  if (!user) return false;

  let changed = false;
  const currentBalances = normalizeBalances(user.balances);

  if (!user.balances) {
    user.balances = currentBalances;
    changed = true;
  } else {
    for (const currency of CURRENCIES) {
      if (user.balances[currency] === undefined || user.balances[currency] === null) {
        user.balances[currency] = currentBalances[currency];
        changed = true;
      }
    }
  }

  if (!user.weeklyIncome) {
    user.weeklyIncome = normalizeWeeks(user.weeklyIncome);
    changed = true;
  } else {
    for (const currency of CURRENCIES) {
      const values = user.weeklyIncome[currency];
      if (!Array.isArray(values) || values.length < 5) {
        user.weeklyIncome = normalizeWeeks(user.weeklyIncome);
        changed = true;
        break;
      }
    }
  }

  if (user.currencyVersion !== 1) {
    const primary = primaryCurrency(user);
    const balances = normalizeBalances(user.balances);
    const hasBalances = CURRENCIES.some((currency) => balances[currency] !== 0);
    const legacyMoney = round2(Number(user.totalMoney) || 0);

    if (!hasBalances && legacyMoney !== 0) {
      balances[primary] = legacyMoney;
      user.balances = balances;
      changed = true;
    }

    const weeks = normalizeWeeks(user.weeklyIncome);
    const hasWeeks = CURRENCIES.some((currency) => weeks[currency].some((value) => value !== 0));
    const legacyWeeks = [
      user.totalWeek1,
      user.totalWeek2,
      user.totalWeek3,
      user.totalWeek4,
      user.totalWeek5,
    ].map((value) => round2(Number(value) || 0));

    if (!hasWeeks && legacyWeeks.some((value) => value !== 0)) {
      weeks[primary] = legacyWeeks;
      user.weeklyIncome = weeks;
      changed = true;
    }

    user.currencyVersion = 1;
    changed = true;
  }

  return changed;
};

/** Equivalente para el documento de gastos (semanas por moneda). */
export const ensureSpentCurrency = (spent, primary = DEFAULT_CURRENCY) => {
  if (!spent) return false;

  let changed = false;

  if (!spent.weeklySpent) {
    spent.weeklySpent = normalizeWeeks(spent.weeklySpent);
    changed = true;
  } else {
    for (const currency of CURRENCIES) {
      const values = spent.weeklySpent[currency];
      if (!Array.isArray(values) || values.length < 5) {
        spent.weeklySpent = normalizeWeeks(spent.weeklySpent);
        changed = true;
        break;
      }
    }
  }

  if (spent.currencyVersion !== 1) {
    const weeks = normalizeWeeks(spent.weeklySpent);
    const hasWeeks = CURRENCIES.some((currency) => weeks[currency].some((value) => value !== 0));
    const legacyWeeks = [
      spent.totalWeek1Spent,
      spent.totalWeek2Spent,
      spent.totalWeek3Spent,
      spent.totalWeek4Spent,
      spent.totalWeek5Spent,
    ].map((value) => round2(Number(value) || 0));

    if (!hasWeeks && legacyWeeks.some((value) => value !== 0)) {
      weeks[normalizeCurrency(primary)] = legacyWeeks;
      spent.weeklySpent = weeks;
      changed = true;
    }

    spent.currencyVersion = 1;
    changed = true;
  }

  return changed;
};
