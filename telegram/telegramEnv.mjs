import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** Raíz del proyecto (un nivel arriba de `telegram/`). */
export const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function parseEnv(content) {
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
}

/**
 * Carga las credenciales de Telegram desde el entorno o desde `.env` en la raíz.
 * Prioriza las variables de entorno del proceso sobre el archivo.
 */
export async function loadTelegramEnv() {
  let envValues = {};

  try {
    envValues = parseEnv(await readFile(path.join(projectRoot, '.env'), 'utf8'));
  } catch {
    // Si no existe .env se usan solamente las variables de entorno.
  }

  const token = process.env.TOKENTELEGRAM || envValues.TOKENTELEGRAM;
  const chatId = process.env.CHAT_ID_TELEGRAM || envValues.CHAT_ID_TELEGRAM;
  const errorsChatId = process.env.ERRORS_ID || envValues.ERRORS_ID || '';

  if (!token || !chatId) {
    throw new Error(
      'Faltan TOKENTELEGRAM o CHAT_ID_TELEGRAM en .env (raíz del proyecto) o en el entorno.',
    );
  }

  return { token, chatId, errorsChatId };
}
