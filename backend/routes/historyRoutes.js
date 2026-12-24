import express from 'express';
import { History } from '../models/history.js';
import { User } from '../models/user.js';
import { isPositiveAmount, parseAmount } from '../utils/money.js';
import { HttpError } from '../utils/httpError.js';
import { parseCurrency } from '../utils/currency.js';
import { convertOperationAmount } from '../utils/primaryCurrency.js';
import { getHistoryForExport, getHistoryPage, toCsv } from '../utils/historyQuery.js';

const router = express.Router();

// Record history for the authenticated user
router.post('/user', async (req, res) => {
  try {
    const { nameMovement, typeOperation, money } = req.body;

    const amount = parseAmount(money);

    if (typeof nameMovement !== 'string' || !nameMovement.trim()) {
      return res
        .status(400)
        .json({ error: 'El nombre del movimiento es requerido', status: 'false' });
    }

    if (typeof typeOperation !== 'string' || !typeOperation.trim()) {
      return res.status(400).json({ error: 'El tipo de operación es requerido', status: 'false' });
    }

    if (!isPositiveAmount(amount)) {
      return res.status(400).json({ error: 'El monto debe ser mayor a 0', status: 'false' });
    }

    const currency = parseCurrency(req.body.currency);
    const user = await User.findById(req.userId).select('preferredCurrency');

    if (!user) throw new HttpError(404, 'Usuario no encontrado');

    const stored = await convertOperationAmount(user, amount, currency);

    const history = new History({
      user_id: req.userId,
      nameMovement: nameMovement.trim(),
      typeOperation: typeOperation.trim(),
      money: stored.amount,
      currency: stored.currency,
    });
    const historySave = await history.save();

    return res
      .status(201)
      .json({ message: 'History recorded successfully', status: 'true', history: historySave });
  } catch (error) {
    if (error instanceof HttpError) {
      return res.status(error.status).json({ error: error.message, status: 'false' });
    }
    console.error('Error saving history:', error);
    return res.status(500).json({ error: 'Error saving history', status: 'false' });
  }
});

// Historial completo (activo + archivado) con filtros y paginación
router.get('/', async (req, res) => {
  try {
    return res.status(200).json(await getHistoryPage(req.userId, req.query));
  } catch (error) {
    if (error instanceof HttpError) {
      return res.status(error.status).json({ error: error.message, status: 'false' });
    }

    console.error('Error fetching history:', error);
    return res.status(500).json({ error: 'Error fetching history', status: 'false' });
  }
});

// Exportación CSV del historial filtrado
router.get('/export', async (req, res) => {
  try {
    const rows = await getHistoryForExport(req.userId, req.query);
    const filename = `zent-movimientos-${new Date().toISOString().slice(0, 10)}.csv`;

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Cache-Control', 'no-store');

    return res.status(200).send(toCsv(rows));
  } catch (error) {
    if (error instanceof HttpError) {
      return res.status(error.status).json({ error: error.message, status: 'false' });
    }

    console.error('Error exporting history:', error);
    return res.status(500).json({ error: 'Error exporting history', status: 'false' });
  }
});

// Historial reciente (compatibilidad)
router.get('/user', async (req, res) => {
  try {
    const history = await History.find({ user_id: req.userId }).sort({ createdAt: -1 }).limit(5);

    return res.status(200).json({ history, status: 'true' });
  } catch (error) {
    console.error('Error fetching history:', error);
    return res.status(500).json({ error: 'Error fetching history', status: 'false' });
  }
});

export default router;
