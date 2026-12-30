import mongoose from 'mongoose';

/**
 * Credencial de larga duración para iniciar sesión con la huella del
 * dispositivo. El token original nunca se guarda: solo su hash SHA-256.
 * Se rota en cada uso y se revoca al desactivar el desbloqueo biométrico.
 */
const deviceTokenSchema = new mongoose.Schema(
  {
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    tokenHash: {
      type: String,
      required: true,
      unique: true,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    lastUsedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true },
);

// Mongo elimina solo las credenciales caducadas (la ruta también comprueba la fecha).
deviceTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const DeviceToken = mongoose.model('DeviceToken', deviceTokenSchema);
