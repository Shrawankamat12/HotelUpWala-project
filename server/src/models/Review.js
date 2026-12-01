import mongoose from 'mongoose';
import { REVIEW_STATUS } from '../constants/index.js';
const schema = new mongoose.Schema({
  hotelId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hotel', required: true, index: true },
  vendorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Vendor', required: true },
  customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  bookingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking' }, // required for real reviews; absent only for demo seed reviews
  rating: { type: Number, required: true, min: 1, max: 5 },
  title: { type: String, maxlength: 120 },
  comment: { type: String, required: true, minlength: 10, maxlength: 2000 },
  subRatings: { cleanliness: { type: Number, min: 1, max: 5 }, service: { type: Number, min: 1, max: 5 }, location: { type: Number, min: 1, max: 5 }, value: { type: Number, min: 1, max: 5 } },
  status: { type: String, enum: Object.values(REVIEW_STATUS), default: REVIEW_STATUS.PENDING },
  moderationNote: String, moderatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, moderatedAt: Date,
  vendorReply: { text: String, repliedAt: Date },
  verifiedStay: { type: Boolean, default: true },
  seed: { type: Boolean, default: false },
}, { timestamps: true });
schema.index({ bookingId: 1 }, { unique: true, partialFilterExpression: { bookingId: { $type: 'objectId' } } }); // one review per stay
schema.index({ hotelId: 1, status: 1, createdAt: -1 });
export default mongoose.model('Review', schema);
