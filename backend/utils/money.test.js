import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addAmount,
  isPositiveAmount,
  parseAmount,
  percentage,
  round2,
  subtractAmount,
} from './money.js';

test('parseAmount acepta numbers', () => {
  assert.equal(parseAmount(1234.567), 1234.57);
  assert.equal(parseAmount(0.5), 0.5);
  assert.equal(parseAmount(0), 0);
});

test('parseAmount acepta formato es-VE con puntos de miles y coma decimal', () => {
  assert.equal(parseAmount('1.234,56'), 1234.56);
  assert.equal(parseAmount('10.000'), 10000);
  assert.equal(parseAmount('1.234.567,89'), 1234567.89);
  assert.equal(parseAmount('0,5'), 0.5);
  assert.equal(parseAmount(' 1 234,50 '), 1234.5);
});

test('parseAmount acepta formato JSON con punto decimal', () => {
  assert.equal(parseAmount('1234.56'), 1234.56);
  assert.equal(parseAmount('0.99'), 0.99);
  assert.equal(parseAmount('1250'), 1250);
});

test('parseAmount rechaza valores inválidos', () => {
  assert.ok(Number.isNaN(parseAmount('abc')));
  assert.ok(Number.isNaN(parseAmount('')));
  assert.ok(Number.isNaN(parseAmount(null)));
  assert.ok(Number.isNaN(parseAmount(undefined)));
  assert.ok(Number.isNaN(parseAmount({})));
  assert.ok(Number.isNaN(parseAmount(Infinity)));
});

test('isPositiveAmount exige un número mayor a 0', () => {
  assert.equal(isPositiveAmount(1), true);
  assert.equal(isPositiveAmount(0.01), true);
  assert.equal(isPositiveAmount(0), false);
  assert.equal(isPositiveAmount(-5), false);
  assert.equal(isPositiveAmount(NaN), false);
});

test('percentage calcula y limita entre 0 y 100', () => {
  assert.equal(percentage(50, 200), 25);
  assert.equal(percentage(300, 200), 100);
  assert.equal(percentage(0, 200), 0);
  assert.equal(percentage(10, 0), 0);
  assert.equal(percentage(-10, 100), 0);
});

test('addAmount y subtractAmount evitan errores de coma flotante', () => {
  assert.equal(addAmount(0.1, 0.2), 0.3);
  assert.equal(subtractAmount(0.3, 0.1), 0.2);
  assert.equal(addAmount(1000.15, 2000.35), 3000.5);
});

test('round2 redondea a 2 decimales', () => {
  assert.equal(round2(1.005), 1.01);
  assert.equal(round2(2.675), 2.68);
  assert.equal(round2(10), 10);
});

test('sumar importes de una máscara no concatena strings', () => {
  const total = addAmount(0, parseAmount('10.000,50'));
  const next = addAmount(total, parseAmount('500,25'));

  assert.equal(next, 10500.75);
});
