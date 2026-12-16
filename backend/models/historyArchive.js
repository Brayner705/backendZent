import mongoose from 'mongoose';

const historyArchiveSchema = new mongoose.Schema({
  originalId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
    unique: true,
  },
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
    required: true,
  },
  archivedAt: {
    type: Date,
    default: Date.now,
    index: true,
  },
});

historyArchiveSchema.index({ user_id: 1, createdAt: -1 });

export const HistoryArchive = mongoose.model('HistoryArchive', historyArchiveSchema);
