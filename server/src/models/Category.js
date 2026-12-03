import mongoose from 'mongoose';
// A category is a customer-facing browse group. `match` lets a category be driven by another hotel attribute
// (e.g. "Couple Friendly" -> hotel.coupleFriendly=true, "Resorts" -> propertyType "Resort") so tiles never lead to empty pages.
const schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, unique: true },
  slug: { type: String, required: true, unique: true, lowercase: true },
  icon: String, // e.g. Font Awesome class kept from the static site
  image: { url: String, publicId: String, storage: { type: String, enum: ['cloudinary', 'local'] } },
  description: String,
  match: { field: { type: String, enum: ['category', 'coupleFriendly', 'propertyType'], default: 'category' }, value: String },
  order: { type: Number, default: 0 },
  active: { type: Boolean, default: true },
}, { timestamps: true });
export default mongoose.model('Category', schema);
