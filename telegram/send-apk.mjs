import { access, stat } from 'node:fs/promises';
import path from 'node:path';
import { createTelegramBot } from './botTelegram.mjs';
import { projectRoot } from './telegramEnv.mjs';

const DEFAULT_APK_CANDIDATES = [
  path.join(projectRoot, 'android', 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk'),
  path.join(projectRoot, 'android', 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk'),
];

async function resolveDefaultApk() {
  for (const candidate of DEFAULT_APK_CANDIDATES) {
    try {
      await access(candidate);
      return candidate;
    } catch {
      // Probar el siguiente candidato.
    }
  }

  return DEFAULT_APK_CANDIDATES[0];
}

const apkPath = process.argv[2] ? path.resolve(process.argv[2]) : await resolveDefaultApk();

try {
  await access(apkPath);
} catch {
  console.error(`No se encontró el APK: ${apkPath}`);
  console.error(
    'Compílalo con: pnpm build && npx cap sync android && cd android && gradlew.bat assembleRelease',
  );
  process.exit(1);
}

const stats = await stat(apkPath);
const sizeInMb = (stats.size / (1024 * 1024)).toFixed(1);
const caption = process.argv[3] ?? `APK ZentDinero (${sizeInMb} MB)`;

try {
  const bot = await createTelegramBot();
  const messageId = await bot.sendDocument(apkPath, caption);
  console.log(`APK enviado a Telegram correctamente (message_id ${messageId ?? 'desconocido'}).`);
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}
