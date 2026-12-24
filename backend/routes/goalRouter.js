import express from 'express';
import mongoose from 'mongoose';
import { Goals } from '../models/goal.js';
import { User } from '../models/user.js';
import { HttpError } from '../utils/httpError.js';
import {
  addAmount,
  isPositiveAmount,
  parseAmount,
  percentage,
  round2,
  subtractAmount,
} from '../utils/money.js';
import { ensureUserCurrency, parseCurrency } from '../utils/currency.js';
import { ensureBalanceSettings } from '../utils/balanceSettings.js';
import { convertOperationAmount } from '../utils/primaryCurrency.js';
import { sessionOptions, withSession, withTransaction } from '../utils/transactions.js';

const router = express.Router();

const listGoals = (userId) => Goals.find({ user_id: userId });

const applySavingsToBalance = async (
  userId,
  amount,
  currency,
  session = null,
  operation = 'save',
) => {
  const user = await withSession(User.findById(userId), session);

  if (!user) throw new HttpError(404, 'Usuario no encontrado');

  ensureUserCurrency(user);
  ensureBalanceSettings(user);

  if (user.balanceSettings.savings) {
    user.balances[currency] =
      operation === 'withdraw'
        ? addAmount(user.balances[currency], amount)
        : subtractAmount(user.balances[currency], amount);
  }

  await user.save(sessionOptions(session));
};

// Create a goal
router.post('/', async (req, res) => {
  const userId = req.userId;
  const { nameGoal, totalGoal } = req.body;
  const target = parseAmount(totalGoal);

  if (typeof nameGoal !== 'string' || !nameGoal.trim()) {
    return res.status(400).json({ message: 'El nombre de la meta es requerido' });
  }

  if (!isPositiveAmount(target)) {
    return res.status(400).json({ message: 'El monto de la meta debe ser mayor a 0' });
  }

  let currency;
  try {
    currency = parseCurrency(req.body.currency);
  } catch (error) {
    if (error instanceof HttpError) {
      return res.status(error.status).json({ message: error.message });
    }
    throw error;
  }

  try {
    const user = await User.findById(userId).select('preferredCurrency');
    if (!user) return res.status(404).json({ message: 'Usuario no encontrado' });

    const stored = await convertOperationAmount(user, target, currency);

    const newGoal = new Goals({
      user_id: userId,
      nameGoal: nameGoal.trim(),
      totalGoal: stored.amount,
      currency: stored.currency,
    });

    await newGoal.save();

    return res.status(200).json({
      message: 'Se ha registrado con exito la meta',
      goals: await listGoals(userId),
    });
  } catch (error) {
    if (error instanceof HttpError) {
      return res.status(error.status).json({ message: error.message });
    }

    if (error.code === 11000) {
      return res.status(400).json({ message: 'Ya existe una meta con ese nombre' });
    }

    console.error('Ha ocurrido un error en el servidor: ', error);
    return res.status(500).json({ message: 'Ha ocurrido un error en el servidor' });
  }
});

// Get all goals
router.get('/', async (req, res) => {
  try {
    return res.status(200).json({
      message: 'Se obtuvieron las metas con exito',
      goals: await listGoals(req.userId),
    });
  } catch (error) {
    console.error('Ha ocurrido un error: ', error);
    return res.status(500).json({ message: 'Ha ocurrido un error' });
  }
});

// Legacy: guardar ahorro por nombre (compatibilidad)
router.put('/', async (req, res) => {
  const userId = req.userId;
  const { nameGoal, totalToSaved } = req.body;
  const amount = parseAmount(totalToSaved);

  if (typeof nameGoal !== 'string' || !nameGoal.trim()) {
    return res.status(400).json({ message: 'El nombre de la meta es requerido' });
  }

  if (!isPositiveAmount(amount)) {
    return res.status(400).json({ message: 'El monto a guardar debe ser mayor a 0' });
  }

  try {
    const goal = await Goals.findOne({ user_id: userId, nameGoal });

    if (!goal) return res.status(404).json({ message: 'No se encontro la meta' });

    const restGoal = subtractAmount(subtractAmount(goal.totalGoal, goal.totalSaved), amount);
    if (restGoal < 0) {
      return res.status(401).json({
        message: 'Ya has cumplido con esta meta',
        goals: goal,
        iscomplete: true,
      });
    }

    await applySavingsToBalance(userId, amount, goal.currency || 'VES');

    goal.totalSaved = addAmount(goal.totalSaved, amount);
    goal.percentage = percentage(goal.totalSaved, goal.totalGoal);
    await goal.save();

    return res.status(200).json({
      message: 'Se ha actualizado la meta con exito',
      goals: await listGoals(userId),
    });
  } catch (error) {
    if (error instanceof HttpError) {
      return res.status(error.status).json({ message: error.message });
    }

    console.error('Ha ocurrido un error: ', error);
    return res.status(500).json({ message: 'Ha ocurrido un error en el servidor' });
  }
});

// Agregar ahorro a una meta por id
router.post('/:id/save', async (req, res) => {
  const userId = req.userId;
  const { id } = req.params;
  const amount = parseAmount(req.body?.amount);

  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({ message: 'Identificador de meta inválido' });
  }

  if (!isPositiveAmount(amount)) {
    return res.status(400).json({ message: 'El monto a guardar debe ser mayor a 0' });
  }

  try {
    let updatedGoal;

    await withTransaction(async (session) => {
      const goal = await withSession(Goals.findOne({ _id: id, user_id: userId }), session);

      if (!goal) throw new HttpError(404, 'No se encontro la meta');

      const restGoal = subtractAmount(subtractAmount(goal.totalGoal, goal.totalSaved), amount);
      if (restGoal < 0) {
        throw new HttpError(401, 'El monto supera lo que falta para cumplir la meta');
      }

      await applySavingsToBalance(userId, amount, goal.currency || 'VES', session);

      goal.totalSaved = addAmount(goal.totalSaved, amount);
      goal.percentage = percentage(goal.totalSaved, goal.totalGoal);
      await goal.save(sessionOptions(session));
      updatedGoal = goal;
    });

    return res.status(200).json({
      message: 'Ahorro registrado',
      goals: await listGoals(userId),
      goal: updatedGoal,
    });
  } catch (error) {
    if (error instanceof HttpError) {
      if (error.status === 401) {
        return res.status(401).json({
          message: error.message,
          goals: await listGoals(userId),
          iscomplete: false,
        });
      }

      return res.status(error.status).json({ message: error.message });
    }

    console.error('Ha ocurrido un error al guardar el ahorro: ', error);
    return res.status(500).json({ message: 'Ha ocurrido un error en el servidor' });
  }
});

// Retirar ahorro de una meta por id
router.post('/:id/withdraw', async (req, res) => {
  const userId = req.userId;
  const { id } = req.params;
  const amount = parseAmount(req.body?.amount);

  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({ message: 'Identificador de meta inválido' });
  }

  if (!isPositiveAmount(amount)) {
    return res.status(400).json({ message: 'El monto a retirar debe ser mayor a 0' });
  }

  try {
    let updatedGoal;

    await withTransaction(async (session) => {
      const goal = await withSession(Goals.findOne({ _id: id, user_id: userId }), session);

      if (!goal) throw new HttpError(404, 'No se encontro la meta');

      const saved = round2(Number(goal.totalSaved) || 0);
      if (amount > saved) {
        throw new HttpError(400, 'El monto a retirar supera lo ahorrado en esta meta');
      }

      await applySavingsToBalance(userId, amount, goal.currency || 'VES', session, 'withdraw');

      goal.totalSaved = subtractAmount(saved, amount);
      goal.percentage = percentage(goal.totalSaved, goal.totalGoal);
      await goal.save(sessionOptions(session));
      updatedGoal = goal;
    });

    return res.status(200).json({
      message: 'Retiro registrado',
      goals: await listGoals(userId),
      goal: updatedGoal,
    });
  } catch (error) {
    if (error instanceof HttpError) {
      return res.status(error.status).json({ message: error.message });
    }

    console.error('Ha ocurrido un error al retirar el ahorro: ', error);
    return res.status(500).json({ message: 'Ha ocurrido un error en el servidor' });
  }
});

// Editar una meta (nombre, monto objetivo y moneda)
router.put('/:id', async (req, res) => {
  const userId = req.userId;
  const { id } = req.params;
  const { nameGoal, totalGoal } = req.body;
  const target = parseAmount(totalGoal);

  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({ message: 'Identificador de meta inválido' });
  }

  if (typeof nameGoal !== 'string' || !nameGoal.trim()) {
    return res.status(400).json({ message: 'El nombre de la meta es requerido' });
  }

  if (!isPositiveAmount(target)) {
    return res.status(400).json({ message: 'El monto de la meta debe ser mayor a 0' });
  }

  let currency;
  try {
    currency = parseCurrency(req.body.currency);
  } catch (error) {
    if (error instanceof HttpError) {
      return res.status(error.status).json({ message: error.message });
    }
    throw error;
  }

  try {
    const user = await User.findById(userId).select('preferredCurrency');
    if (!user) return res.status(404).json({ message: 'Usuario no encontrado' });

    const stored = await convertOperationAmount(user, target, currency);
    const goal = await Goals.findOne({ _id: id, user_id: userId });

    if (!goal) return res.status(404).json({ message: 'No se encontro la meta' });

    const saved = round2(Number(goal.totalSaved) || 0);

    if (saved > 0 && stored.currency !== (goal.currency || 'VES')) {
      return res.status(400).json({
        message: 'No puedes cambiar la moneda de una meta con ahorros registrados',
      });
    }

    if (saved > stored.amount) {
      return res.status(400).json({
        message: 'Lo ahorrado supera el nuevo monto objetivo de la meta',
      });
    }

    goal.nameGoal = nameGoal.trim();
    goal.totalGoal = stored.amount;
    goal.currency = stored.currency;
    goal.percentage = percentage(saved, stored.amount);
    await goal.save();

    return res.status(200).json({
      message: 'Meta actualizada',
      goals: await listGoals(userId),
      goal,
    });
  } catch (error) {
    if (error instanceof HttpError) {
      return res.status(error.status).json({ message: error.message });
    }

    if (error.code === 11000) {
      return res.status(400).json({ message: 'Ya existe una meta con ese nombre' });
    }

    console.error('Ha ocurrido un error al editar la meta: ', error);
    return res.status(500).json({ message: 'Ha ocurrido un error en el servidor' });
  }
});

// Eliminar una meta
router.delete('/:id', async (req, res) => {
  const userId = req.userId;
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({ message: 'Identificador de meta inválido' });
  }

  try {
    const deleted = await Goals.findOneAndDelete({ _id: id, user_id: userId });

    if (!deleted) return res.status(404).json({ message: 'No se encontro la meta' });

    return res.status(200).json({
      message: 'Meta eliminada',
      goals: await listGoals(userId),
    });
  } catch (error) {
    console.error('Ha ocurrido un error al eliminar la meta: ', error);
    return res.status(500).json({ message: 'Ha ocurrido un error en el servidor' });
  }
});

export default router;
