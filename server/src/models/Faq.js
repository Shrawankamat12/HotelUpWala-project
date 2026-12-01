import mongoose from 'mongoose';
const schema = new mongoose.Schema({
  question: { type: String, required: true, maxlength: 300 },
  answer: { type: String, required: true, maxlength: 3000 },
  category: { type: String, default: 'general' },
  order: { type: Number, default: 0 },
  active: { type: Boolean, default: true },
}, { timestamps: true });
schema.index({ active: 1, category: 1, order: 1 });
export default mongoose.model('Faq', schema);
