import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { requireAuth } from './auth.js';
import { ensurePrimaryCurrencyReady } from './utils/primaryCurrency.js';
import incomeRoutes from './routes/incomeRoutes.js';
import loginRoutes from './routes/loginRoutes.js';
import biometricRoutes from './routes/biometricRoutes.js';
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
app.use(cookieParser());

/*
 * CORS con credenciales: la sesión viaja en una cookie httpOnly, así que el
 * origen debe reflejarse exactamente (nunca `*`). La app Android (Capacitor)
 * usa https://localhost o capacitor://localhost y debe estar siempre permitida.
 * En producción se añade la lista exacta de CORS_ORIGINS para el frontend web.
 */
const isProduction = process.env.NODE_ENV === 'production';

const envOrigins = (process.env.CORS_ORIGINS ?? '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

const defaultOrigins = [
  'https://localhost',
  'capacitor://localhost',
  ...(isProduction ? [] : ['http://localhost:4200', 'http://localhost']),
];

const allowedOrigins = new Set([...defaultOrigins, ...envOrigins]);

const isVercelPreview = (origin) => /^https:\/\/[\w-]+\.vercel\.app$/.test(origin);

const isAllowedOrigin = (origin) => {
  if (!origin) return true;
  if (allowedOrigins.has(origin)) return true;
  return envOrigins.length === 0 && isVercelPreview(origin);
};

app.use(
  cors({
    origin(origin, callback) {
      // Sin Origin: apps nativas, curl, health checks.
      return callback(null, isAllowedOrigin(origin));
    },
    credentials: true,
    allowedHeaders: ['Content-Type', 'X-Requested-With'],
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  }),
);

/*
 * Protección CSRF para cookies SameSite=None: las peticiones que modifican
 * datos deben venir de un origen permitido y llevar la cabecera propia que
 * solo envía la app. Las preflight OPTIONS ya las responde el middleware CORS.
 */
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

const requireTrustedClient = (req, res, next) => {
  if (SAFE_METHODS.has(req.method)) return next();

  const origin = req.get('origin');

  if (origin && !isAllowedOrigin(origin)) {
    return res.status(403).json({ error: 'Origen no permitido', status: 'false' });
  }

  if (req.get('x-requested-with') !== 'ZentApp') {
    return res.status(403).json({ error: 'Solicitud no permitida', status: 'false' });
  }

  return next();
};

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
app.use('/auth/biometric/login', loginLimiter);
app.use('/auth/user/record', registerLimiter);
app.use('/errors', errorReportLimiter);

app.use('/auth', requireTrustedClient);
app.use('/auth', registerRouter);
app.use('/auth', biometricRoutes);
app.use('/auth', loginRoutes);
app.use('/errors', errorRoutes);
app.use('/exchange-rate', exchangeRateRoutes);
app.use('/health', healthRoutes);
app.use('/tasks', taskRoutes);

// Todo lo que sigue requiere una cookie de sesión válida y la moneda principal consolidada.
const protectedRoute = [requireTrustedClient, requireAuth, ensurePrimaryCurrencyReady];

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
