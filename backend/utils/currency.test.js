import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addToWeekMap,
  emptyWeekMap,
  ensureSpentCurrency,
  ensureUserCurrency,
  normalizeCurrency,
  normalizeWeeks,
  parseCurrency,
  weekTotals,
} from './currency.js';

test('normalizeCurrency acepta códigos y símbolos', () => {
  assert.equal(normalizeCurrency('VES'), 'VES');
  assert.equal(normalizeCurrency('Bs'), 'VES');
  assert.equal(normalizeCurrency('$'), 'USD');
  assert.equal(normalizeCurrency('usd'), 'USD');
  assert.equal(normalizeCurrency('S/'), 'PEN');
  assert.equal(normalizeCurrency('otra'), 'VES');
});

test('parseCurrency usa el valor por defecto o rechaza monedas inválidas', () => {
  assert.equal(parseCurrency(undefined), 'VES');
  assert.equal(parseCurrency('USD'), 'USD');

  assert.throws(() => parseCurrency('XYZ'), /moneda/i);
});

test('addToWeekMap suma en la moneda correcta y weekTotals separa totales', () => {
  const map = addToWeekMap(emptyWeekMap(), 'USD', 100);
  const updated = addToWeekMap(map, 'USD', 50.25);
  const withVes = addToWeekMap(updated, 'VES', 30);

  assert.equal(weekTotals(withVes).USD, 150.25);
  assert.equal(weekTotals(withVes).VES, 30);
  assert.equal(weekTotals(withVes).PEN, 0);
});

test('normalizeWeeks completa monedas y semanas faltantes', () => {
  const weeks = normalizeWeeks({ USD: [10] });

  assert.deepEqual(weeks.USD, [10, 0, 0, 0, 0]);
  assert.deepEqual(weeks.VES, [0, 0, 0, 0, 0]);
  assert.deepEqual(weeks.PEN, [0, 0, 0, 0, 0]);
});

test('ensureUserCurrency migra totalMoney y semanas antiguas una sola vez', () => {
  const user = {
    preferredCurrency: 'VES',
    totalMoney: 1500,
    totalWeek1: 100,
    totalWeek2: 0,
    totalWeek3: 0,
    totalWeek4: 0,
    totalWeek5: 0,
  };

  assert.equal(ensureUserCurrency(user), true);
  assert.equal(user.balances.VES, 1500);
  assert.equal(user.weeklyIncome.VES[0], 100);
  assert.equal(user.currencyVersion, 1);

  assert.equal(ensureUserCurrency(user), false);
  assert.equal(user.balances.VES, 1500);
});

test('ensureUserCurrency no duplica si el usuario ya tiene saldos', () => {
  const user = {
    preferredCurrency: 'USD',
    totalMoney: 1500,
    balances: { VES: 0, USD: 200, PEN: 0 },
    weeklyIncome: emptyWeekMap(),
    currencyVersion: undefined,
  };

  ensureUserCurrency(user);

  assert.equal(user.balances.USD, 200);
  assert.equal(user.balances.VES, 0);
  assert.equal(user.currencyVersion, 1);
});

test('ensureSpentCurrency migra las semanas de gastos antiguas', () => {
  const spent = {
    totalWeek1Spent: 40,
    totalWeek2Spent: 0,
    totalWeek3Spent: 0,
    totalWeek4Spent: 0,
    totalWeek5Spent: 10,
  };

  assert.equal(ensureSpentCurrency(spent, 'USD'), true);
  assert.equal(spent.weeklySpent.USD[0], 40);
  assert.equal(spent.weeklySpent.USD[4], 10);
  assert.equal(spent.currencyVersion, 1);

  assert.equal(ensureSpentCurrency(spent, 'USD'), false);
});
