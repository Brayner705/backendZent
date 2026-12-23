# Telegram

Utilidades para enviar notificaciones y el APK de ZentDinero a un chat de Telegram mediante un bot.

## Configuración

En la raíz del proyecto debe existir `.env` (ignorado por Git) con:

```text
TOKENTELEGRAM=tu-token-de-bot
CHAT_ID_TELEGRAM=tu-chat-id
ERRORS_ID=tu-chat-id-del-grupo-de-errores
```

- `CHAT_ID_TELEGRAM`: recibe los APK y notificaciones normales.
- `ERRORS_ID`: recibe **solo** los errores de la app (backend, frontend y app móvil).

No subas `.env` al repositorio. También se aceptan `TOKENTELEGRAM`, `CHAT_ID_TELEGRAM` y `ERRORS_ID` como variables de entorno del proceso (necesarias en Vercel para el backend).

## Archivos

- `botTelegram.mjs`: cliente sin dependencias para enviar mensajes, fotos y documentos. También funciona por consola.
- `send-apk.mjs`: envía el APK de ZentDinero al chat configurado (`CHAT_ID_TELEGRAM`).
- `telegramEnv.mjs`: carga y valida las credenciales desde `.env` o el entorno.

## Uso

Enviar un mensaje de prueba:

```powershell
node telegram/botTelegram.mjs "Notificación de prueba de ZentDinero"
```

Enviar el APK por defecto (busca `android/app/build/outputs/apk/release/app-release.apk` y, si no existe, `.../debug/app-debug.apk`):

```powershell
node telegram/send-apk.mjs
```

Enviar otro APK o cambiar el mensaje:

```powershell
node telegram/send-apk.mjs ruta\al\archivo.apk "APK de prueba"
```

## Uso desde código

```js
import { createTelegramBot } from './telegram/botTelegram.mjs';

const bot = await createTelegramBot();
await bot.sendMessage('Se registró un ingreso');
await bot.sendPhoto('ruta/captura.png', 'Captura de pantalla');
await bot.sendDocument('ruta/reporte.pdf', 'Reporte');
```
