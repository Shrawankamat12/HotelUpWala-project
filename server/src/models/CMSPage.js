import mongoose from 'mongoose';
// Static/editable pages: about, privacy-policy, terms-conditions, cancellation-policy, home (homepage section copy), etc.
const schema = new mongoose.Schema({
  slug: { type: String, required: true, unique: true, lowercase: true },
  title: { type: String, required: true },
  content: { type: String, default: '' }, // HTML/markdown rendered by the frontend; sanitised before storage
  image: { url: String, publicId: String, storage: { type: String, enum: ['cloudinary', 'local'] } },
  heroTitle: { type: String, trim: true, maxlength: 150 },
  heroSubtitle: { type: String, trim: true, maxlength: 300 },
  heroIntervalMs: { type: Number, min: 2500, max: 15000 },
  sections: [{ key: String, title: String, body: String, items: [String], order: Number, visible: Boolean, icon: String }], // structured blocks for public pages and homepage layout
  metaTitle: String, metaDescription: String,
  published: { type: Boolean, default: false },
  isDemoContent: { type: Boolean, default: false }, // legal text must be replaced by counsel-approved copy
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });
export default mongoose.model('CMSPage', schema);
