import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_BALANCE_SETTINGS,
  ensureBalanceSettings,
  normalizeBalanceSettings,
} from './balanceSettings.js';

test('normalizeBalanceSettings usa valores por defecto para usuarios antiguos', () => {
  assert.deepEqual(normalizeBalanceSettings(undefined), DEFAULT_BALANCE_SETTINGS);
  assert.deepEqual(normalizeBalanceSettings({}), {
    debts: true,
    loans: true,
    savings: false,
  });
});

test('normalizeBalanceSettings respeta los valores booleanos guardados', () => {
  assert.deepEqual(normalizeBalanceSettings({ debts: false, loans: false, savings: true }), {
    debts: false,
    loans: false,
    savings: true,
  });
});

test('ensureBalanceSettings completa el usuario una sola vez', () => {
  const user = {};

  assert.equal(ensureBalanceSettings(user), true);
  assert.deepEqual(user.balanceSettings, {
    debts: true,
    loans: true,
    savings: false,
  });

  assert.equal(ensureBalanceSettings(user), false);
  assert.equal(ensureBalanceSettings(null), false);
});
