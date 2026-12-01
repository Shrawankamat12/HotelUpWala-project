import mongoose from 'mongoose';
const schema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  hotelId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hotel', required: true },
}, { timestamps: { createdAt: true, updatedAt: false } });
schema.index({ userId: 1, hotelId: 1 }, { unique: true });
schema.index({ userId: 1, createdAt: -1 });
export default mongoose.model('Wishlist', schema);
