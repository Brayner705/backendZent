import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { buildHistoryMatch, toCsv } from './historyQuery.js';

const userId = new mongoose.Types.ObjectId().toString();

test('buildHistoryMatch filtra por tipo', () => {
  assert.equal(buildHistoryMatch(userId, { type: 'spent' }).typeOperation, 'Spent');
  assert.equal(buildHistoryMatch(userId, { type: 'income' }).typeOperation, 'Income');
  assert.equal(buildHistoryMatch(userId, { type: 'otros' }).typeOperation, undefined);
});

test('buildHistoryMatch escapa la búsqueda', () => {
  const match = buildHistoryMatch(userId, { search: 'a+b(c)' });

  assert.equal(match.nameMovement.$regex, 'a\\+b\\(c\\)');
  assert.equal(match.nameMovement.$options, 'i');
});

test('buildHistoryMatch usa días de Caracas', () => {
  const match = buildHistoryMatch(userId, { from: '2026-12-14', to: '2026-12-14' });

  assert.equal(match.createdAt.$gte.toISOString(), '2026-12-14T04:00:00.000Z');
  assert.equal(match.createdAt.$lt.toISOString(), '2026-12-15T04:00:00.000Z');
});

test('buildHistoryMatch rechaza fechas imposibles', () => {
  assert.throws(() => buildHistoryMatch(userId, { from: '2026-02-30' }), /fecha/i);
  assert.throws(() => buildHistoryMatch(userId, { to: '2026-13-01' }), /fecha/i);
});

test('buildHistoryMatch filtra por moneda', () => {
  assert.deepEqual(buildHistoryMatch(userId, { currency: 'USD' }).$or, [{ currency: 'USD' }]);

  const ves = buildHistoryMatch(userId, { currency: 'VES' });
  assert.equal(ves.$or.length, 3);

  assert.throws(() => buildHistoryMatch(userId, { currency: 'XYZ' }), /moneda/i);
});

test('toCsv agrega BOM, cabecera, moneda y escapa fórmulas', () => {
  const csv = toCsv([
    {
      createdAt: new Date('2026-12-14T12:00:00.000Z'),
      typeOperation: 'Income',
      nameMovement: '=SUM(A1)',
      money: 12.5,
      currency: 'USD',
    },
  ]);

  assert.ok(csv.startsWith('\uFEFFFecha,Tipo,Descripción,Moneda,Monto'));
  assert.ok(csv.includes(`"'=SUM(A1)"`));
  assert.ok(csv.includes('"12.50"'));
  assert.ok(csv.includes('"Ingreso"'));
  assert.ok(csv.includes('"USD"'));
});
