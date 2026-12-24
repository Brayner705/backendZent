import mongoose from 'mongoose';
import bcrypt from 'bcrypt';

const userSchema = new mongoose.Schema({
  user_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    index: true,
  },
  username: {
    type: String,
    required: true,
    unique: true,
    trim: true,
  },
  password: {
    type: String,
    required: true,
    select: false,
  },
  preferredCurrency: {
    type: String,
    default: 'VES',
  },
  primaryCurrencyVersion: {
    type: Number,
    default: 0,
  },
  totalMoney: {
    type: Number,
    default: 0,
  },
  balances: {
    VES: { type: Number, default: 0 },
    USD: { type: Number, default: 0 },
    PEN: { type: Number, default: 0 },
  },
  weeklyIncome: {
    VES: { type: [Number], default: () => [0, 0, 0, 0, 0] },
    USD: { type: [Number], default: () => [0, 0, 0, 0, 0] },
    PEN: { type: [Number], default: () => [0, 0, 0, 0, 0] },
  },
  currencyVersion: {
    type: Number,
  },
  balanceSettings: {
    debts: { type: Boolean, default: true },
    loans: { type: Boolean, default: true },
    savings: { type: Boolean, default: false },
  },
  totalMoneySaving: {
    type: Number,
    default: 0,
  },
  totalMoneySpent: {
    type: Number,
    default: 0,
  },
  totalMoneyDebt: {
    type: Number,
    default: 0,
  },
  totalWeek1: {
    type: Number,
    default: 0,
  },
  totalWeek2: {
    type: Number,
    default: 0,
  },
  totalWeek3: {
    type: Number,
    default: 0,
  },
  totalWeek4: {
    type: Number,
    default: 0,
  },
  totalWeek5: {
    type: Number,
    default: 0,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

userSchema.pre('save', async function () {
  if (!this.isModified('password')) return;

  try {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
  } catch (err) {
    throw new Error(`Error hashing password: ${err.message}`);
  }
});

userSchema.methods.comparePassword = async function (candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};

// Nunca exponer el hash de la contraseña ni metadatos internos al cliente.
userSchema.set('toJSON', {
  transform(_doc, ret) {
    delete ret.password;
    delete ret.__v;
    return ret;
  },
});

export const User = mongoose.model('User', userSchema);
