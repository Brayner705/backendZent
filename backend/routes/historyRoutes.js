import express from 'express';
import { History } from '../models/history.js';
import { isPositiveAmount, parseAmount } from '../utils/money.js';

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

    const history = new History({
      user_id: req.userId,
      nameMovement: nameMovement.trim(),
      typeOperation: typeOperation.trim(),
      money: amount,
    });
    const historySave = await history.save();

    return res
      .status(201)
      .json({ message: 'History recorded successfully', status: 'true', history: historySave });
  } catch (error) {
    console.error('Error saving history:', error);
    return res.status(500).json({ error: 'Error saving history', status: 'false' });
  }
});

// Get history for the authenticated user, limited to 5 records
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
