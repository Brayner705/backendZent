import express from 'express';
import jwt from 'jsonwebtoken';
import { requireAuth } from '../auth.js';
import { SESSION_COOKIE, SESSION_TTL_HOURS, sessionCookieOptions } from '../sessionCookie.js';
import { DeviceToken } from '../models/deviceToken.js';
import { User } from '../models/user.js';
import {
  biometricTokenExpiry,
  generateBiometricToken,
  hashBiometricToken,
} from '../utils/biometric.js';

const router = express.Router();

/** Un usuario puede tener la app en varios dispositivos, pero no ilimitados. */
const MAX_TOKENS_PER_USER = 5;

const invalidCredential = (res) =>
  res.status(401).json({ error: 'Credencial biométrica no válida', status: 'false' });

// Crea la credencial del dispositivo actual (requiere sesión iniciada).
router.post('/biometric/register', requireAuth, async (req, res) => {
  try {
    const now = new Date();

    await DeviceToken.deleteMany({ user_id: req.userId, expiresAt: { $lte: now } });

    const active = await DeviceToken.find({ user_id: req.userId })
      .sort({ createdAt: 1 })
      .select('_id');

    if (active.length >= MAX_TOKENS_PER_USER) {
      const remove = active.slice(0, active.length - MAX_TOKENS_PER_USER + 1).map((doc) => doc._id);
      await DeviceToken.deleteMany({ _id: { $in: remove } });
    }

    const token = generateBiometricToken();
    const expiresAt = biometricTokenExpiry();

    await DeviceToken.create({
      user_id: req.userId,
      tokenHash: hashBiometricToken(token),
      expiresAt,
    });

    return res.status(201).json({
      message: 'Credencial biométrica creada',
      status: 'true',
      token,
      expiresAt,
    });
  } catch (error) {
    console.error('Biometric register error:', error);
    return res
      .status(500)
      .json({ error: 'No se pudo crear la credencial biométrica', status: 'false' });
  }
});

// Inicia sesión intercambiando la credencial por una cookie de sesión.
router.post('/biometric/login', async (req, res) => {
  const { token } = req.body ?? {};

  if (typeof token !== 'string' || token.length < 32) {
    return invalidCredential(res);
  }

  try {
    const record = await DeviceToken.findOne({
      tokenHash: hashBiometricToken(token),
      expiresAt: { $gt: new Date() },
    });

    if (!record) {
      return invalidCredential(res);
    }

    const user = await User.findById(record.user_id);

    if (!user) {
      await DeviceToken.deleteOne({ _id: record._id });
      return invalidCredential(res);
    }

    // Rotación: el token usado deja de servir aunque alguien lo haya copiado.
    const newToken = generateBiometricToken();
    record.tokenHash = hashBiometricToken(newToken);
    record.expiresAt = biometricTokenExpiry();
    record.lastUsedAt = new Date();
    await record.save();

    const sessionToken = jwt.sign({ sub: user._id.toString() }, process.env.JWT_SECRET, {
      expiresIn: `${SESSION_TTL_HOURS}h`,
    });

    res.cookie(SESSION_COOKIE, sessionToken, sessionCookieOptions);

    return res.status(200).json({
      message: 'Login biométrico correcto',
      status: 'true',
      userId: user._id,
      username: user.username,
      token: newToken,
      expiresAt: record.expiresAt,
    });
  } catch (error) {
    console.error('Biometric login error:', error);
    return res.status(500).json({ error: 'Error al iniciar con biometría', status: 'false' });
  }
});

// Revoca la credencial: del dispositivo indicado o todas las del usuario.
router.post('/biometric/revoke', requireAuth, async (req, res) => {
  const { token } = req.body ?? {};

  try {
    if (typeof token === 'string' && token) {
      await DeviceToken.deleteOne({
        user_id: req.userId,
        tokenHash: hashBiometricToken(token),
      });
    } else {
      await DeviceToken.deleteMany({ user_id: req.userId });
    }

    return res.status(200).json({ message: 'Credencial biométrica eliminada', status: 'true' });
  } catch (error) {
    console.error('Biometric revoke error:', error);
    return res
      .status(500)
      .json({ error: 'No se pudo eliminar la credencial biométrica', status: 'false' });
  }
});

export default router;
