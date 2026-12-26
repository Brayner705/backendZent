export const SESSION_COOKIE = 'zent_session';
export const SESSION_TTL_HOURS = 7;
export const SESSION_TTL_MS = SESSION_TTL_HOURS * 60 * 60 * 1000;

const isProduction = process.env.NODE_ENV === 'production';

/**
 * En producción la app Android (https://localhost) y el backend viven en
 * sitios distintos, así que la cookie necesita SameSite=None y Secure para
 * viajar en las peticiones con credenciales. En local se usa Lax sobre HTTP.
 */
export const sessionCookieOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: isProduction ? 'none' : 'lax',
  path: '/',
  maxAge: SESSION_TTL_MS,
};

export const clearSessionCookieOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: isProduction ? 'none' : 'lax',
  path: '/',
};
