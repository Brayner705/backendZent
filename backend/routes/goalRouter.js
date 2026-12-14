import express from 'express';
import { Goals } from '../models/goal.js';
import {
  addAmount,
  isPositiveAmount,
  parseAmount,
  percentage,
  subtractAmount,
} from '../utils/money.js';

const router = express.Router();

// Save a goal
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

  try {
    const newGoal = new Goals({
      user_id: userId,
      nameGoal: nameGoal.trim(),
      totalGoal: target,
    });

    await newGoal.save();

    const goals = await Goals.find({ user_id: userId });

    return res.status(200).json({
      message: 'Se ha registrado con exito la meta',
      goals,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ message: 'Ya existe una meta con ese nombre' });
    }
    console.error('Ha ocurrido un error en el servidor: ', error);

    return res.status(500).json({
      message: 'Ha ocurrido un error en el servidor',
    });
  }
});

// Get all goals
router.get('/', async (req, res) => {
  try {
    const goals = await Goals.find({ user_id: req.userId });

    return res.status(200).json({
      message: 'Se obtuvieron las metas con exito',
      goals,
    });
  } catch (error) {
    console.error('Ha ocurrido un error: ', error);

    return res.status(500).json({
      message: 'Ha ocurrido un error',
    });
  }
});

// update a goal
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

    if (!goal) {
      return res.status(404).json({ message: 'No se encontro la meta' });
    }

    const restGoal = subtractAmount(subtractAmount(goal.totalGoal, goal.totalSaved), amount);
    if (restGoal < 0) {
      return res.status(401).json({
        message: 'Ya has cumplido con esta meta',
        goals: goal,
        iscomplete: true,
      });
    }

    goal.totalSaved = addAmount(goal.totalSaved, amount);
    goal.percentage = percentage(goal.totalSaved, goal.totalGoal);

    await goal.save();

    const goals = await Goals.find({ user_id: userId }).select(
      'nameGoal totalGoal totalSaved percentage',
    );

    return res.status(200).json({
      message: 'Se ha actualizado la meta con exito',
      goals,
    });
  } catch (error) {
    console.error('Ha ocurrido un error: ', error);
    return res.status(500).json({ message: 'Ha ocurrido un error en el servidor' });
  }
});

export default router;
