import mongoose from 'mongoose';
import { OTP_PURPOSE } from '../constants/index.js';

const schema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
  channel: { type: String, enum: ['email', 'mobile'], required: true },
  target: { type: String, required: true }, // email address or 10-digit mobile
  purpose: { type: String, enum: Object.values(OTP_PURPOSE), required: true },
  codeHash: { type: String, required: true },
  salt: { type: String, required: true },
  expiresAt: { type: Date, required: true },
  attempts: { type: Number, default: 0 },
  maxAttempts: { type: Number, default: 5 },
  consumedAt: Date,
  resendCount: { type: Number, default: 0 },
  lastSentAt: { type: Date, default: Date.now },
}, { timestamps: true });
schema.index({ target: 1, purpose: 1, createdAt: -1 });
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 3600 }); // keep an hour after expiry for audit, then purge
export default mongoose.model('OTPVerification', schema);
