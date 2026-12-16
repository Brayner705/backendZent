import 'dotenv/config';
import mongoose from 'mongoose';
import { dropLegacyGlobalIndexes } from './utils/indexes.js';

/**
 * Conexión a MongoDB con reintentos y backoff lineal.
 * No termina el proceso: quien llama decide qué hacer si falla.
 */
export const connectDB = async ({ attempts = 5, delayMs = 2000 } = {}) => {
  const uri = process.env.MONGO_URL;

  if (!uri) throw new Error('MONGO_URL no está definida en las variables de entorno');

  let lastError;

  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const connection = await mongoose.connect(uri, {
        serverSelectionTimeoutMS: 10000,
      });

      console.log(`MongoDB conectado: ${connection.connection.host}/${connection.connection.name}`);

      await dropLegacyGlobalIndexes();

      return connection;
    } catch (error) {
      lastError = error;
      console.error(`MongoDB intento ${attempt}/${attempts} falló: ${error.message}`);

      if (attempt < attempts) {
        await new Promise((resolve) => setTimeout(resolve, delayMs * attempt));
      }
    }
  }

  throw lastError;
};
