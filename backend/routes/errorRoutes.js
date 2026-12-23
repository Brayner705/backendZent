import express from 'express';
import { formatClientErrorReport, sendTelegramError } from '../services/telegramErrors.js';

const router = express.Router();

const cleanText = (value, maxLength) =>
  typeof value === 'string' ? value.trim().slice(0, maxLength) : '';

// Recibe errores del frontend/app móvil y los reenvía al grupo de errores.
router.post('/report', async (req, res) => {
  const body = req.body ?? {};
  const message = cleanText(body.message, 1000);

  if (!message) {
    return res.status(400).json({ error: 'El mensaje de error es requerido', status: 'false' });
  }

  const payload = {
    source: cleanText(body.source, 40) || 'app',
    message,
    stack: cleanText(body.stack, 4000),
    context: cleanText(body.context, 200),
    url: cleanText(body.url, 500),
    userAgent: cleanText(body.userAgent, 300),
  };

  const result = await sendTelegramError(
    formatClientErrorReport(payload),
    `client:${payload.context}:${payload.message}`,
  );

  return res.status(202).json({ status: 'ok', forwarded: Boolean(result.ok) });
});

export default router;
