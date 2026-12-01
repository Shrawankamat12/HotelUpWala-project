import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  gateway: { type: String, required: true },
  eventId: { type: String, required: true },
  eventType: String,
  status: { type: String, enum: ['received', 'processed', 'ignored', 'failed'], default: 'received' },
  error: String,
  processedAt: Date,
  payload: { type: mongoose.Schema.Types.Mixed, select: false },
}, { timestamps: true });
schema.index({ gateway: 1, eventId: 1 }, { unique: true });
export default mongoose.model('WebhookEvent', schema);
