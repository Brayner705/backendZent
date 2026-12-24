import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const API_BASE = 'https://api.telegram.org';
const REQUEST_TIMEOUT_MS = 10_000;
const MAX_MESSAGE_LENGTH = 3900;
const DEDUPE_WINDOW_MS = 60_000;
const RATE_WINDOW_MS = 60_000;
const MAX_REPORTS_PER_WINDOW = 20;

const baseConsoleError = console.error.bind(console);
const rootEnvPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../.env');

let rootEnvValues = null;
let consoleReporterInstalled = false;
let windowStart = 0;
let windowCount = 0;
const recentErrors = new Map();

const parseEnv = (content) => {
  const values = {};

  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;

    const separator = line.indexOf('=');
    if (separator <= 0) continue;

    const key = line.slice(0, separator).trim();
    let value = line.slice(separator + 1).trim();

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    values[key] = value;
  }

  return values;
};

const getRootEnv = () => {
  if (rootEnvValues) return rootEnvValues;

  try {
    rootEnvValues = parseEnv(readFileSync(rootEnvPath, 'utf8'));
  } catch {
    rootEnvValues = {};
  }

  return rootEnvValues;
};

const getTelegramErrorsConfig = () => {
  const rootEnv = getRootEnv();

  return {
    token: process.env.TOKENTELEGRAM || rootEnv.TOKENTELEGRAM,
    errorsChatId: process.env.ERRORS_ID || rootEnv.ERRORS_ID,
  };
};

const formatDate = () =>
  new Date().toLocaleString('es-VE', {
    timeZone: 'America/Caracas',
    dateStyle: 'short',
    timeStyle: 'medium',
  });

const truncate = (text, maxLength = MAX_MESSAGE_LENGTH) =>
  text.length > maxLength ? `${text.slice(0, maxLength - 3)}...` : text;

const formatConsoleArgs = (args) =>
  args
    .map((value) => {
      if (value instanceof Error) {
        return value.stack || `${value.name}: ${value.message}`;
      }

      if (typeof value === 'string') return value;

      try {
        return JSON.stringify(value);
      } catch {
        return String(value);
      }
    })
    .filter((value) => value && value !== '{}')
    .join(' ');

/**
 * Las advertencias experimentales/deprecación de Node no son fallos de la app
 * y no deben llegar al grupo de errores (p. ej. USE_MAIN_CONTEXT_DEFAULT_LOADER).
 */
const isIgnorableNodeWarning = (args, detail) => {
  if (args.some((value) => value instanceof Error)) return false;

  const text = detail.trim();
  return (
    /(?:Experimental|Deprecation)Warning:/.test(text) ||
    /^\(node:\d+\)\s/.test(text) ||
    /Use `node --trace-warnings/.test(text)
  );
};

const shouldSend = (dedupeKey) => {
  const now = Date.now();
  const key = dedupeKey.slice(0, 300);
  const lastSent = recentErrors.get(key);

  if (lastSent && now - lastSent < DEDUPE_WINDOW_MS) {
    return false;
  }

  if (now - windowStart >= RATE_WINDOW_MS) {
    windowStart = now;
    windowCount = 0;
  }

  if (windowCount >= MAX_REPORTS_PER_WINDOW) {
    return false;
  }

  windowCount += 1;
  recentErrors.set(key, now);

  if (recentErrors.size > 100) {
    const cutoff = now - DEDUPE_WINDOW_MS;
    for (const [errorKey, sentAt] of recentErrors) {
      if (sentAt < cutoff) recentErrors.delete(errorKey);
    }
  }

  return true;
};

/**
 * Envía un reporte de error al grupo de Telegram configurado en ERRORS_ID.
 * Nunca lanza: los fallos del propio reportero se registran con el console.error original.
 */
export const sendTelegramError = async (text, dedupeKey = text) => {
  const message = truncate(String(text ?? '').trim());
  if (!message) return { ok: false, skipped: true };

  const { token, errorsChatId } = getTelegramErrorsConfig();

  if (!token || !errorsChatId) {
    baseConsoleError(
      '[telegram-errors] Faltan TOKENTELEGRAM o ERRORS_ID en el entorno; no se envió el error.',
    );
    return { ok: false, skipped: true };
  }

  if (!shouldSend(String(dedupeKey ?? message))) {
    return { ok: false, skipped: true };
  }

  try {
    const response = await fetch(`${API_BASE}/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: errorsChatId,
        text: message,
        disable_web_page_preview: true,
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    const result = await response.json().catch(() => null);

    if (!response.ok || !result?.ok) {
      throw new Error(result?.description ?? `HTTP ${response.status}`);
    }

    return { ok: true };
  } catch (error) {
    const detalle = error instanceof Error ? error.message : String(error);
    baseConsoleError(`[telegram-errors] No se pudo enviar el error a Telegram: ${detalle}`);
    return { ok: false };
  }
};

export const formatBackendErrorReport = (text) =>
  truncate(`🚨 Error en ZentDinero (backend)\n🕒 ${formatDate()}\n\n${text}`);

export const formatClientErrorReport = ({
  source = 'app',
  message,
  stack = '',
  context = '',
  url = '',
  userAgent = '',
} = {}) => {
  const lines = [
    `🚨 Error en ZentDinero (${source || 'app'})`,
    `🕒 ${formatDate()}`,
    `📍 Contexto: ${context || 'app'}`,
  ];

  if (url) lines.push(`🔗 ${url}`);
  if (userAgent) lines.push(`📱 ${userAgent}`);

  lines.push('', `Mensaje: ${message || 'Sin mensaje'}`);
  if (stack) lines.push('', 'Stack:', stack);

  return truncate(lines.join('\n'));
};

/**
 * Redirige los console.error del backend (rutas, jobs, conexión, etc.) al grupo
 * de errores. Se instala desde main.js para no afectar a los tests que importan app.js.
 */
export const installConsoleErrorReporter = () => {
  if (consoleReporterInstalled) return;
  consoleReporterInstalled = true;

  console.error = (...args) => {
    baseConsoleError(...args);

    try {
      const detail = formatConsoleArgs(args);
      if (detail && !isIgnorableNodeWarning(args, detail)) {
        const signature = args
          .map((value) =>
            value instanceof Error ? `${value.name}: ${value.message}` : String(value ?? ''),
          )
          .join(' ');
        void sendTelegramError(formatBackendErrorReport(detail), `backend:${signature}`);
      }
    } catch (error) {
      baseConsoleError('[telegram-errors] Error formateando el reporte:', error);
    }
  };

  process.on('uncaughtExceptionMonitor', (error, origin) => {
    const detail = `Excepción no controlada (${origin}): ${error?.stack || error}`;
    void sendTelegramError(formatBackendErrorReport(detail));
  });
};
