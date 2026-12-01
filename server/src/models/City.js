import mongoose from 'mongoose';
const schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  key: { type: String, required: true, unique: true, lowercase: true }, // lower-cased name used for matching
  state: String,
  country: { type: String, default: 'India' },
  image: { url: String, publicId: String },
  popular: { type: Boolean, default: false },
  active: { type: Boolean, default: true },
  order: { type: Number, default: 0 },
}, { timestamps: true });
export default mongoose.model('City', schema);
