import mongoose from 'mongoose';

// Refresh tokens are stored only as SHA-256 hashes. Each login starts a "family"; every refresh rotates the
// token inside the family. Re-use of an already-rotated token revokes the whole family (theft detection).
const schema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  familyId: { type: String, required: true, index: true },
  tokenHash: { type: String, required: true, unique: true },
  audience: { type: String, required: true }, // customer | vendor | admin
  expiresAt: { type: Date, required: true },
  revokedAt: Date,
  revokedReason: String,
  replacedByHash: String,
  userAgent: { type: String, maxlength: 300 },
  ip: String,
}, { timestamps: true });
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 }); // TTL cleanup
export default mongoose.model('RefreshToken', schema);
