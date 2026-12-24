import test from 'node:test';
import assert from 'node:assert/strict';
import { convertAmount } from './primaryCurrency.js';
import { HttpError } from './httpError.js';

test('convertAmount convierte USD a VES con la tasa BCV', () => {
  assert.equal(convertAmount(100, 'USD', 'VES', 40), 4000);
  assert.equal(convertAmount(12.5, 'USD', 'VES', 36.5), 456.25);
});

test('convertAmount convierte VES a USD con la tasa BCV', () => {
  assert.equal(convertAmount(4000, 'VES', 'USD', 40), 100);
  assert.equal(convertAmount(100, 'VES', 'USD', 40), 2.5);
});

test('convertAmount no requiere tasa si la moneda es la misma', () => {
  assert.equal(convertAmount(150.5, 'VES', 'VES', null), 150.5);
  assert.equal(convertAmount(150.5, 'USD', 'USD', null), 150.5);
});

test('convertAmount rechaza tasas inválidas y monedas sin tasa (PEN)', () => {
  assert.throws(
    () => convertAmount(100, 'USD', 'VES', 0),
    (error) => {
      return error instanceof HttpError && error.status === 503;
    },
  );
  assert.throws(
    () => convertAmount(100, 'PEN', 'VES', 40),
    (error) => {
      return error instanceof HttpError && error.status === 400;
    },
  );
});
