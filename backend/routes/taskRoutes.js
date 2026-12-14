import express from 'express';
import { runDailyTasks } from '../jobs/dailyTasks.js';

const router = express.Router();

const requireCronSecret = (req, res, next) => {
  const secret = process.env.CRON_SECRET;

  if (!secret) {
    return res.status(503).json({ error: 'CRON_SECRET no está configurado' });
  }

  if (req.headers.authorization !== `Bearer ${secret}`) {
    return res.status(401).json({ error: 'No autorizado' });
  }

  return next();
};

const dailyHandler = async (req, res) => {
  try {
    const summary = await runDailyTasks();
    return res.status(200).json({ ok: true, ...summary });
  } catch (error) {
    console.error('Error ejecutando tareas diarias:', error);
    return res.status(500).json({ ok: false, error: 'Error ejecutando tareas diarias' });
  }
};

// Vercel Cron invoca con GET; se acepta POST para ejecuciones manuales.
router.get('/daily', requireCronSecret, dailyHandler);
router.post('/daily', requireCronSecret, dailyHandler);

export default router;
