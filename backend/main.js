import 'dotenv/config';
import app from './app.js';
import { connectDB } from './db.js';
import { installConsoleErrorReporter } from './services/telegramErrors.js';

installConsoleErrorReporter();

const PORT = process.env.PORT || 3000;

if (!process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET no está definido en las variables de entorno');
}

try {
  // En serverless la instancia puede reciclarse: menos reintentos para no
  // agotar el tiempo de la función.
  await connectDB({ attempts: process.env.VERCEL ? 2 : 5 });
} catch (error) {
  console.error('No se pudo conectar a MongoDB:', error.message);

  if (!process.env.VERCEL) {
    process.exit(1);
  }
}

if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
  });
}

export default app;
