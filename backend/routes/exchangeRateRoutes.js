import express from 'express';
import { getExchangeRates } from '../services/exchangeRate.js';

const router = express.Router();

/**
 * Tasas BCV y paralelo para mostrar en la app. El pago de deudas y préstamos
 * usa el mismo servicio en caché desde el servidor.
 */
router.get('/', async (req, res) => {
  try {
    return res.json(await getExchangeRates());
  } catch (error) {
    console.error('Error obteniendo tasas de cambio:', error.message);
    return res.status(503).json({ error: 'No se pudieron obtener las tasas de cambio' });
  }
});

export default router;
