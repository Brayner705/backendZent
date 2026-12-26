import express from 'express';
import jwt from 'jsonwebtoken';
import { requireAuth } from '../auth.js';
import {
  SESSION_COOKIE,
  SESSION_TTL_HOURS,
  clearSessionCookieOptions,
  sessionCookieOptions,
} from '../sessionCookie.js';
import { User } from '../models/user.js';
import { History } from '../models/history.js';
import { Goals } from '../models/goal.js';
import { ensureUserCurrency, normalizeBalances, primaryCurrency } from '../utils/currency.js';
import { ensurePrimaryCurrencyReady } from '../utils/primaryCurrency.js';

const router = express.Router();

// Login
router.post('/user/login', async (req, res) => {
  const { username, password } = req.body ?? {};

  if (typeof username !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ error: 'Datos inválidos', status: 'false' });
  }

  const normalizedUsername = username.trim();

  if (!normalizedUsername || !password) {
    return res.status(400).json({ error: 'Usuario y contraseña son requeridos', status: 'false' });
  }

  try {
    const user = await User.findOne({ username: normalizedUsername }).select('+password');

    // Mismo mensaje para usuario inexistente y contraseña incorrecta para no
    // permitir enumerar cuentas.
    if (!user) {
      return res.status(401).json({ error: 'Credenciales incorrectas', status: 'false' });
    }

    const match = await user.comparePassword(password);

    if (!match) {
      return res.status(401).json({ error: 'Credenciales incorrectas', status: 'false' });
    }

    const token = jwt.sign({ sub: user._id.toString() }, process.env.JWT_SECRET, {
      expiresIn: `${SESSION_TTL_HOURS}h`,
    });

    res.cookie(SESSION_COOKIE, token, sessionCookieOptions);

    return res.status(200).json({
      message: 'Login successful',
      status: 'true',
      userId: user._id,
      username: user.username,
      totalMoney: user.totalMoney,
    });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({ error: 'Error during login', status: 'false' });
  }
});

// Cierre de sesión: elimina la cookie httpOnly en el navegador/WebView.
router.post('/user/logout', (req, res) => {
  res.clearCookie(SESSION_COOKIE, clearSessionCookieOptions);
  return res.status(200).json({ message: 'Sesión cerrada', status: 'true' });
});

// Comprueba si la cookie de sesión sigue siendo válida al arrancar la app.
router.get('/session', requireAuth, async (req, res) => {
  try {
    const user = await User.findById(req.userId).select('username').lean();

    if (!user) {
      res.clearCookie(SESSION_COOKIE, clearSessionCookieOptions);
      return res.status(401).json({ error: 'Sesión no válida', status: 'false' });
    }

    return res.status(200).json({
      userId: user._id.toString(),
      username: user.username,
    });
  } catch (error) {
    console.error('Error checking session:', error);
    return res.status(500).json({ error: 'Error al comprobar la sesión', status: 'false' });
  }
});

// Datos del dashboard del usuario autenticado
router.get('/dashboard', requireAuth, ensurePrimaryCurrencyReady, async (req, res) => {
  try {
    const userId = req.userId;

    const [user, lastHistory, goal] = await Promise.all([
      User.findById(userId),
      History.find({ user_id: userId }).sort({ createdAt: -1 }).limit(10),
      Goals.findOne({ user_id: userId }),
    ]);

    if (!user) {
      return res.status(404).json({ error: 'User not found', status: 'false' });
    }

    if (ensureUserCurrency(user)) await user.save();

    return res.status(200).json({
      balances: normalizeBalances(user.balances),
      primaryCurrency: primaryCurrency(user),
      username: user.username,
      lastHistory,
      goal: goal ?? {
        _id: '',
        nameGoal: '',
        totalSaved: 0,
        totalGoal: 0,
        percentage: 0,
        currency: 'VES',
      },
    });
  } catch (error) {
    console.error('Error fetching dashboard data:', error);
    return res.status(500).json({ error: 'Error fetching dashboard data', status: 'false' });
  }
});

export default router;
