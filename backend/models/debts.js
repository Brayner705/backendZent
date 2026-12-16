import mongoose from 'mongoose';

const debtsSchema = new mongoose.Schema({
  user_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  nameDebts: {
    type: String,
    required: true,
  },
  totalDebt: {
    type: Number,
    required: true,
  },
  totalPaid: {
    type: Number,
    required: true,
    default: 0,
  },
  interest: {
    type: Number,
    required: true,
    default: 0,
  },
  percentageInterest: {
    type: Number,
    required: true,
    default: 0,
  },
  saveDebtTotal: {
    type: Number,
    required: true,
    default: 0,
  },
  percentagePaid: {
    type: Number,
    required: true,
    default: 0,
  },
  lastInterestAppliedAt: {
    type: Date,
    default: null,
  },
  currency: {
    type: String,
    enum: ['VES', 'USD', 'PEN'],
    default: 'VES',
  },
});

// El nombre de la deuda es único por usuario, no globalmente.
debtsSchema.index({ user_id: 1, nameDebts: 1 }, { unique: true });

export const Debts = mongoose.model('Debts', debtsSchema);
