import test from 'node:test';
import assert from 'node:assert/strict';
import {
  daysInMonth,
  getCaracasDateParts,
  getWeekOfMonthCaracas,
  isLastDayOfMonth,
  startOfCaracasDay,
} from './date.js';

test('getCaracasDateParts usa la zona de Venezuela (UTC-4)', () => {
  // 2026-12-15 03:30 UTC = 2026-12-14 23:30 en Caracas (lunes)
  const parts = getCaracasDateParts(new Date('2026-12-15T03:30:00Z'));

  assert.deepEqual(parts, { year: 2026, month: 12, day: 14, weekday: 'Mon' });
});

test('getCaracasDateParts cruza el cambio de mes', () => {
  // 2026-12-01 02:00 UTC = 2026-11-30 22:00 en Caracas
  const parts = getCaracasDateParts(new Date('2026-12-01T02:00:00Z'));

  assert.equal(parts.year, 2026);
  assert.equal(parts.month, 11);
  assert.equal(parts.day, 30);
});

test('startOfCaracasDay devuelve las 04:00 UTC (00:00 Caracas)', () => {
  const start = startOfCaracasDay(new Date('2026-12-15T03:30:00Z'));

  assert.equal(start.toISOString(), '2026-12-14T04:00:00.000Z');
});

test('daysInMonth contempla años bisiestos', () => {
  assert.equal(daysInMonth(2026, 2), 28);
  assert.equal(daysInMonth(2024, 2), 29);
  assert.equal(daysInMonth(2026, 12), 31);
  assert.equal(daysInMonth(2026, 4), 30);
});

test('isLastDayOfMonth', () => {
  assert.equal(isLastDayOfMonth(2026, 12, 31), true);
  assert.equal(isLastDayOfMonth(2026, 12, 30), false);
  assert.equal(isLastDayOfMonth(2026, 2, 28), true);
});

test('getWeekOfMonthCaracas replica la semana con inicio en domingo', () => {
  // Enero 2026 empieza jueves: 1-3 son semana 1, el domingo 4 es semana 2.
  assert.equal(getWeekOfMonthCaracas(new Date('2026-01-01T16:00:00Z')), 1);
  assert.equal(getWeekOfMonthCaracas(new Date('2026-01-03T16:00:00Z')), 1);
  assert.equal(getWeekOfMonthCaracas(new Date('2026-01-04T16:00:00Z')), 2);
  assert.equal(getWeekOfMonthCaracas(new Date('2026-01-11T16:00:00Z')), 3);
});

test('getWeekOfMonthCaracas respeta el cambio de día en Caracas', () => {
  // 31 dic 2026 es viernes y cae en la semana 5 (diciembre empieza martes).
  assert.equal(getWeekOfMonthCaracas(new Date('2027-01-01T03:30:00Z')), 5);
  // 30 min después ya es 1 de enero en Caracas: semana 1.
  assert.equal(getWeekOfMonthCaracas(new Date('2027-01-01T04:30:00Z')), 1);
});

test('getWeekOfMonthCaracas funciona con meses que empiezan en domingo', () => {
  // Febrero 2026 empieza domingo: el día 1 es semana 1 y el 8 es semana 2.
  assert.equal(getWeekOfMonthCaracas(new Date('2026-02-01T16:00:00Z')), 1);
  assert.equal(getWeekOfMonthCaracas(new Date('2026-02-07T16:00:00Z')), 1);
  assert.equal(getWeekOfMonthCaracas(new Date('2026-02-08T16:00:00Z')), 2);
});
