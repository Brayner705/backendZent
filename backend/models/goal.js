import mongoose from 'mongoose';

const goalSchema = new mongoose.Schema({
  user_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  nameGoal: {
    type: String,
    required: true,
  },
  totalSaved: {
    type: Number,
    required: true,
    default: 0,
  },
  totalGoal: {
    type: Number,
    required: true,
    default: 0,
  },
  percentage: {
    type: Number,
    required: true,
    default: 0,
  },
  currency: {
    type: String,
    enum: ['VES', 'USD', 'PEN'],
    default: 'VES',
  },
});

// El nombre de la meta es único por usuario, no globalmente.
goalSchema.index({ user_id: 1, nameGoal: 1 }, { unique: true });

export const Goals = mongoose.model('Goals', goalSchema);
