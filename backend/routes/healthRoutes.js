import express from 'express';
import mongoose from 'mongoose';

const router = express.Router();

/** Estado del servicio y de la conexión a MongoDB (para monitoreo). */
router.get('/', (req, res) => {
  const connected = mongoose.connection.readyState === 1;

  return res.status(connected ? 200 : 503).json({
    status: connected ? 'ok' : 'degraded',
    db: connected ? 'up' : 'down',
    uptime: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

export default router;
