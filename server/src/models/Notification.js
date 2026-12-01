import mongoose from 'mongoose';
const schema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  type: { type: String, required: true }, // booking_confirmed, booking_cancelled, payout_paid, hotel_approved, announcement ...
  title: { type: String, required: true },
  message: { type: String, required: true },
  data: mongoose.Schema.Types.Mixed, // { bookingId, hotelId, ... } - ids only, never secrets
  readAt: Date,
}, { timestamps: true });
schema.index({ userId: 1, readAt: 1, createdAt: -1 });
schema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 180 }); // keep 180 days
export default mongoose.model('Notification', schema);
