import jwt from 'jsonwebtoken';
import { SESSION_COOKIE } from './sessionCookie.js';

/**
 * Middleware de autenticación.
 * Verifica el JWT guardado en la cookie httpOnly `zent_session` y deja el id
 * del usuario autenticado en `req.userId`. A partir de aquí, las rutas NO
 * deben confiar en ningún `user_id` que venga en la URL o en el body.
 */
export const requireAuth = (req, res, next) => {
  const token = req.cookies?.[SESSION_COOKIE];

  if (typeof token !== 'string' || !token) {
    return res.status(401).json({ error: 'No autenticado', status: 'false' });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);

    if (typeof payload.sub !== 'string' || !payload.sub) {
      return res.status(401).json({ error: 'Token inválido', status: 'false' });
    }

    req.userId = payload.sub;
    return next();
  } catch {
    return res.status(401).json({ error: 'Token inválido o expirado', status: 'false' });
  }
};
