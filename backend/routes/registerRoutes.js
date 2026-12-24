import express from 'express';
import { User } from '../models/user.js';
import { Spent } from '../models/spent.js';

const router = express.Router();

// Registro de usuario
router.post('/user/record', async (req, res) => {
  const { username, password } = req.body ?? {};

  if (typeof username !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ error: 'Datos inválidos', status: false });
  }

  const normalizedUsername = username.trim();

  if (normalizedUsername.length < 4 || normalizedUsername.length > 50) {
    return res
      .status(400)
      .json({ error: 'El usuario debe tener entre 4 y 50 caracteres', status: false });
  }

  if (password.length < 6 || password.length > 128) {
    return res
      .status(400)
      .json({ error: 'La contraseña debe tener entre 6 y 128 caracteres', status: false });
  }

  try {
    const newUser = new User({
      username: normalizedUsername,
      password,
      currencyVersion: 1,
      primaryCurrencyVersion: 1,
    });
    const userSave = await newUser.save();

    // Cada usuario necesita su documento de gastos.
    await Spent.create({ user_id: userSave._id, currencyVersion: 1 });

    return res.status(201).json({
      message: 'User registered successfully',
      status: true,
      user: userSave.toJSON(),
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ error: 'El nombre de usuario ya existe', status: false });
    }
    console.error('Error registering user:', error);
    return res.status(500).json({ error: 'Error registering user', status: false });
  }
});

export default router;
