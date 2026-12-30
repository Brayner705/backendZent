import crypto from 'node:crypto';

/** Días que dura la credencial biométrica guardada en el dispositivo. */
export const BIOMETRIC_TOKEN_TTL_DAYS = 60;
export const BIOMETRIC_TOKEN_TTL_MS = BIOMETRIC_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000;

/** Token opaco de 32 bytes: el cliente solo lo recibe al registrarse/rotarse. */
export const generateBiometricToken = () => crypto.randomBytes(32).toString('hex');

/** En la base solo se guarda el hash: un volcado de datos no revela el token. */
export const hashBiometricToken = (token) =>
  crypto.createHash('sha256').update(String(token)).digest('hex');

export const biometricTokenExpiry = () => new Date(Date.now() + BIOMETRIC_TOKEN_TTL_MS);
