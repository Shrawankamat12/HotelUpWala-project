import mongoose from 'mongoose';
const schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, lowercase: true, trim: true },
  mobile: String,
  subject: { type: String, trim: true, maxlength: 150 },
  message: { type: String, required: true, maxlength: 3000 },
  status: { type: String, enum: ['new', 'in_progress', 'resolved', 'spam'], default: 'new' },
  adminNote: String,
  handledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  ip: String,
}, { timestamps: true });
schema.index({ status: 1, createdAt: -1 });
export default mongoose.model('ContactMessage', schema);
