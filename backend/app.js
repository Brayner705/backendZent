import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { requireAuth } from './auth.js';
import { ensurePrimaryCurrencyReady } from './utils/primaryCurrency.js';
import incomeRoutes from './routes/incomeRoutes.js';
import loginRoutes from './routes/loginRoutes.js';
import registerRouter from './routes/registerRoutes.js';
import historyRoutes from './routes/historyRoutes.js';
import spentRoutes from './routes/spentRoutes.js';
import debtsRoutes from './routes/debtsRoutes.js';
import loandRouter from './routes/loandRoutes.js';
import goalRouter from './routes/goalRouter.js';
import profileRoutes from './routes/profileRoutes.js';
import errorRoutes from './routes/errorRoutes.js';
import exchangeRateRoutes from './routes/exchangeRateRoutes.js';
import healthRoutes from './routes/healthRoutes.js';
import taskRoutes from './routes/taskRoutes.js';

const app = express();

// Detrás del proxy de Vercel, necesario para que el rate limit vea la IP real.
app.set('trust proxy', 1);

app.use(helmet());
app.use(express.json({ limit: '100kb' }));

/*
 * CORS: por defecto solo se permiten los orígenes propios de desarrollo y la
 * app móvil (Capacitor), además de los previews de Vercel. En producción se
 * debe definir CORS_ORIGINS con la lista exacta separada por comas.
 */
const allowedOrigins = (process.env.CORS_ORIGINS ?? '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

const defaultOrigins = [
  'http://localhost:4200',
  'http://localhost',
  'https://localhost',
  'capacitor://localhost',
];

app.use(
  cors({
    origin(origin, callback) {
      // Sin Origin: apps nativas, curl, health checks.
      if (!origin) return callback(null, true);

      if (allowedOrigins.length > 0) {
        return callback(null, allowedOrigins.includes(origin));
      }

      const isLocalOrMobile = defaultOrigins.includes(origin);
      const isVercelPreview = /^https:\/\/[\w-]+\.vercel\.app$/.test(origin);

      return callback(null, isLocalOrMobile || isVercelPreview);
    },
  }),
);

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Demasiados intentos. Inténtalo de nuevo más tarde', status: 'false' },
});

const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Demasiados registros desde esta IP', status: 'false' },
});

const errorReportLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Demasiados reportes de error desde esta IP', status: 'false' },
});

app.use('/auth/user/login', loginLimiter);
app.use('/auth/user/record', registerLimiter);
app.use('/errors', errorReportLimiter);

app.use('/auth', registerRouter);
app.use('/auth', loginRoutes);
app.use('/errors', errorRoutes);
app.use('/exchange-rate', exchangeRateRoutes);
app.use('/health', healthRoutes);
app.use('/tasks', taskRoutes);

// Todo lo que sigue requiere un token válido y la moneda principal consolidada.
const protectedRoute = [requireAuth, ensurePrimaryCurrencyReady];

app.use('/income', ...protectedRoute, incomeRoutes);
app.use('/spent', ...protectedRoute, spentRoutes);
app.use('/history', ...protectedRoute, historyRoutes);
app.use('/debts', ...protectedRoute, debtsRoutes);
app.use('/loand', ...protectedRoute, loandRouter);
app.use('/goal', ...protectedRoute, goalRouter);
app.use('/profile', ...protectedRoute, profileRoutes);

app.use((req, res) => {
  res.status(404).json({ error: 'Ruta no encontrada', status: 'false' });
});

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);

  if (error?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'JSON inválido', status: 'false' });
  }

  console.error(
    `[${new Date().toISOString()}] ${req.method} ${req.originalUrl} -> ${error?.message ?? error}`,
  );
  return res.status(500).json({ error: 'Error interno del servidor', status: 'false' });
});

export default app;
