import mongoose from 'mongoose';
import { History } from '../models/history.js';
import { HistoryArchive } from '../models/historyArchive.js';
import { HttpError } from './httpError.js';
import { normalizeCurrency } from './currency.js';

export const MAX_PAGE_SIZE = 100;
export const MAX_EXPORT_ROWS = 5000;

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const parseDateDay = (value) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;

  const [year, month, day] = value.split('-').map(Number);
  // Medianoche en Venezuela (UTC-4) expresada en UTC.
  const date = new Date(Date.UTC(year, month - 1, day, 4));

  // Date.UTC normaliza fechas imposibles (2026-02-30 -> 2026-03-02).
  if (
    Number.isNaN(date.getTime()) ||
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return date;
};

export const buildHistoryMatch = (userId, query = {}) => {
  if (!mongoose.isValidObjectId(userId)) {
    throw new HttpError(400, 'Usuario inválido');
  }

  const match = { user_id: new mongoose.Types.ObjectId(userId) };

  const type = typeof query.type === 'string' ? query.type.trim() : '';
  if (type === 'income') match.typeOperation = 'Income';
  else if (type === 'spent') match.typeOperation = 'Spent';
  else if (type === 'Income' || type === 'Spent') match.typeOperation = type;

  const search = typeof query.search === 'string' ? query.search.trim() : '';
  if (search.length > 80) {
    throw new HttpError(400, 'La búsqueda es demasiado larga');
  }
  if (search) {
    match.nameMovement = { $regex: escapeRegex(search), $options: 'i' };
  }

  const currencyRaw = typeof query.currency === 'string' ? query.currency.trim() : '';
  if (currencyRaw) {
    const currency = normalizeCurrency(currencyRaw, null);
    if (!currency) throw new HttpError(400, 'Moneda no válida');

    match.$or =
      currency === 'VES'
        ? [{ currency: 'VES' }, { currency: { $exists: false } }, { currency: null }]
        : [{ currency }];
  }

  if (query.from) {
    const from = parseDateDay(query.from);
    if (!from) throw new HttpError(400, 'La fecha "desde" no es válida');
    match.createdAt = { ...(match.createdAt ?? {}), $gte: from };
  }

  if (query.to) {
    const to = parseDateDay(query.to);
    if (!to) throw new HttpError(400, 'La fecha "hasta" no es válida');
    const nextDay = new Date(to.getTime() + 24 * 60 * 60 * 1000);
    match.createdAt = { ...(match.createdAt ?? {}), $lt: nextDay };
  }

  return match;
};

const withArchive = (match) => [
  { $match: match },
  {
    $unionWith: {
      coll: HistoryArchive.collection.name,
      pipeline: [{ $match: match }],
    },
  },
];

const projectFields = {
  $project: {
    _id: 1,
    nameMovement: 1,
    typeOperation: 1,
    money: 1,
    currency: { $ifNull: ['$currency', 'VES'] },
    createdAt: 1,
  },
};

export const getHistoryPage = async (userId, query = {}) => {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(MAX_PAGE_SIZE, Math.max(1, Number.parseInt(query.limit, 10) || 20));
  const match = buildHistoryMatch(userId, query);

  const [items, countResult] = await Promise.all([
    History.aggregate([
      ...withArchive(match),
      { $sort: { createdAt: -1, _id: -1 } },
      projectFields,
      { $skip: (page - 1) * limit },
      { $limit: limit },
    ]),
    History.aggregate([...withArchive(match), { $count: 'total' }]),
  ]);

  const total = countResult[0]?.total ?? 0;
  const totalPages = Math.ceil(total / limit);

  return {
    items,
    page,
    limit,
    total,
    totalPages,
    hasNext: page < totalPages,
    hasPrev: page > 1,
  };
};

export const getHistoryForExport = async (userId, query = {}) => {
  const match = buildHistoryMatch(userId, query);

  return History.aggregate([
    ...withArchive(match),
    { $sort: { createdAt: -1, _id: -1 } },
    projectFields,
    { $limit: MAX_EXPORT_ROWS },
  ]);
};

const csvCell = (value) => {
  let text = String(value ?? '');

  // Evita que una hoja de cálculo interprete el texto como fórmula.
  if (/^[=+\-@]/.test(text)) text = `'${text}`;

  return `"${text.replace(/"/g, '""')}"`;
};

const typeLabel = (type) => (type === 'Income' ? 'Ingreso' : 'Gasto');

export const toCsv = (rows) => {
  const header = ['Fecha', 'Tipo', 'Descripción', 'Moneda', 'Monto'];
  const lines = rows.map((row) =>
    [
      csvCell(row.createdAt instanceof Date ? row.createdAt.toISOString() : row.createdAt),
      csvCell(typeLabel(row.typeOperation)),
      csvCell(row.nameMovement),
      csvCell(row.currency || 'VES'),
      csvCell(Number(row.money).toFixed(2)),
    ].join(','),
  );

  // BOM para que Excel respete los acentos.
  return `\uFEFF${[header.join(','), ...lines].join('\r\n')}`;
};
