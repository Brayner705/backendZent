# Instrucciones para el agente

- Cuando se envíe el APK de ZentDinero por Telegram (`telegram/send-apk.mjs`), incluir también un resumen claro de los cambios realizados desde el APK anterior:
  - Enviar el resumen como mensaje de Telegram junto al APK.
  - Mostrarlo también en la respuesta al usuario.
  - Avisar explícitamente si el APK no incluye algún cambio reciente o si se recompiló sin novedades.
- Para recompilar el APK: `pnpm build`, `npx cap sync android` y `gradlew.bat assembleDebug` usando JDK 21 (`C:\Program Files\Android\Android Studio\jbr`). El APK queda en `android/app/build/outputs/apk/debug/app-debug.apk`.
- El archivo `.env` de la raíz contiene credenciales de Telegram y está ignorado por Git; no mostrar sus valores.
