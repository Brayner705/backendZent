import mongoose from 'mongoose';

const historySchema = new mongoose.Schema({
  user_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  nameMovement: {
    type: String,
    required: true,
  },
  typeOperation: {
    type: String,
    required: true,
  },
  money: {
    type: Number,
    required: true,
  },
  currency: {
    type: String,
    enum: ['VES', 'USD', 'PEN'],
    default: 'VES',
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

historySchema.index({ user_id: 1, typeOperation: 1, createdAt: -1 });

export const History = mongoose.model('History', historySchema);
