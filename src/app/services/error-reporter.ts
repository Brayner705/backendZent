import { Injectable } from '@angular/core';
import { environment } from '../../environments/environment';

interface NormalizedError {
  message: string;
  stack?: string;
}

const DEDUPE_WINDOW_MS = 30_000;
const RATE_WINDOW_MS = 60_000;
const MAX_REPORTS_PER_WINDOW = 10;

const recentErrors = new Map<string, number>();
let windowStart = 0;
let windowCount = 0;

const normalizeError = (error: unknown, depth = 0): NormalizedError => {
  if (error instanceof Error) {
    return {
      message: error.message || error.name || 'Error desconocido',
      stack: error.stack,
    };
  }

  if (error && typeof error === 'object' && depth < 3) {
    const candidate = error as {
      message?: unknown;
      stack?: unknown;
      reason?: unknown;
      error?: unknown;
    };

    if (candidate.error) {
      const nested = normalizeError(candidate.error, depth + 1);
      if (nested.message !== 'Error desconocido') return nested;
    }

    if (candidate.reason) {
      const nested = normalizeError(candidate.reason, depth + 1);
      if (nested.message !== 'Error desconocido') return nested;
    }

    if (typeof candidate.message === 'string' && candidate.message.trim()) {
      return {
        message: candidate.message,
        stack: typeof candidate.stack === 'string' ? candidate.stack : undefined,
      };
    }
  }

  const text = String(error ?? '').trim();
  return { message: text || 'Error desconocido' };
};

const shouldSend = (key: string): boolean => {
  const now = Date.now();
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

  if (recentErrors.size > 50) {
    const cutoff = now - DEDUPE_WINDOW_MS;
    for (const [errorKey, sentAt] of recentErrors) {
      if (sentAt < cutoff) recentErrors.delete(errorKey);
    }
  }

  return true;
};

/**
 * Envía un error de la app al backend, que lo reenvía al grupo de errores de
 * Telegram. Es deliberadamente silencioso para no provocar bucles de errores.
 */
export const reportClientError = (error: unknown, context = 'app'): void => {
  try {
    const normalized = normalizeError(error);
    const safeContext = context.slice(0, 200);
    const key = `${safeContext}:${normalized.message}`;

    if (!shouldSend(key)) return;

    const payload = {
      source: 'frontend',
      message: normalized.message.slice(0, 1000),
      stack: normalized.stack?.slice(0, 4000),
      context: safeContext,
      url: typeof location !== 'undefined' ? location.href.slice(0, 500) : '',
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 300) : '',
    };

    void fetch(`${environment.apiUrl}errors/report`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true,
    }).catch(() => {
      // Si no hay conexión o el backend no responde, no se reintenta.
    });
  } catch {
    // El reportero de errores nunca debe romper la app.
  }
};

@Injectable({
  providedIn: 'root',
})
export class ErrorReporterService {
  report(error: unknown, context = 'app'): void {
    reportClientError(error, context);
  }
}
