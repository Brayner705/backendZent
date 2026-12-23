import { openAsBlob } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadTelegramEnv } from './telegramEnv.mjs';

const API_BASE = 'https://api.telegram.org';
const REQUEST_TIMEOUT_MS = 30_000;
const UPLOAD_TIMEOUT_MS = 5 * 60_000;
const MAX_CAPTION_LENGTH = 1024;

export class TelegramBot {
  constructor({ token, chatId } = {}) {
    if (!token || !chatId) {
      throw new Error('El bot de Telegram requiere token y chatId.');
    }

    this.token = token;
    this.chatId = chatId;
  }

  async #request(method, body, timeoutMs = REQUEST_TIMEOUT_MS) {
    let response;

    try {
      response = await fetch(`${API_BASE}/bot${this.token}/${method}`, {
        method: 'POST',
        body,
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (error) {
      const detalle = error instanceof Error ? error.message : String(error);
      throw new Error(`No se pudo conectar con Telegram: ${detalle}`);
    }

    const result = await response.json().catch(() => null);

    if (!response.ok || !result?.ok) {
      const detalle = result?.description ?? `HTTP ${response.status}`;
      throw new Error(`Telegram rechazó la solicitud: ${detalle}`);
    }

    return result.result;
  }

  /** Envía un mensaje de texto al chat configurado. Devuelve el message_id. */
  async sendMessage(message) {
    const text = String(message ?? '').trim();

    if (!text) {
      throw new Error('El mensaje no puede estar vacío.');
    }

    const body = new URLSearchParams({
      chat_id: this.chatId,
      text,
      disable_web_page_preview: 'true',
    });

    const result = await this.#request('sendMessage', body);
    return result?.message_id;
  }

  async #sendFile(method, field, filePath, caption) {
    const fileBlob = await openAsBlob(filePath);
    const formData = new FormData();

    formData.append('chat_id', this.chatId);
    formData.append(field, fileBlob, path.basename(filePath));
    formData.append('caption', String(caption ?? '').slice(0, MAX_CAPTION_LENGTH));

    const result = await this.#request(method, formData, UPLOAD_TIMEOUT_MS);
    return result?.message_id;
  }

  /** Envía una foto (máximo 1024 caracteres de caption). */
  sendPhoto(filePath, caption = '') {
    return this.#sendFile('sendPhoto', 'photo', filePath, caption);
  }

  /** Envía un documento, por ejemplo un APK o un reporte. */
  sendDocument(filePath, caption = '') {
    return this.#sendFile('sendDocument', 'document', filePath, caption);
  }
}

/** Crea un bot usando las credenciales del entorno o del `.env` de la raíz. */
export async function createTelegramBot() {
  const { token, chatId } = await loadTelegramEnv();
  return new TelegramBot({ token, chatId });
}

/** Crea un bot apuntando al grupo de errores configurado en ERRORS_ID. */
export async function createErrorsBot() {
  const { token, errorsChatId } = await loadTelegramEnv();

  if (!errorsChatId) {
    throw new Error('Falta ERRORS_ID en .env (raíz del proyecto) o en el entorno.');
  }

  return new TelegramBot({ token, chatId: errorsChatId });
}

export default TelegramBot;

const isDirectRun =
  Boolean(process.argv[1]) && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;

if (isDirectRun) {
  const message = process.argv.slice(2).join(' ').trim();

  if (!message) {
    console.error('Uso: node telegram/botTelegram.mjs "mensaje a enviar"');
    process.exit(1);
  }

  try {
    const bot = await createTelegramBot();
    const messageId = await bot.sendMessage(message);
    console.log(
      `Mensaje enviado a Telegram correctamente (message_id ${messageId ?? 'desconocido'}).`,
    );
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}
