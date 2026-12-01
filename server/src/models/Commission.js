import mongoose from 'mongoose';
// One accrual record per booking. Base = room charges after vendor-funded discounts (excludes taxes and platform fee).
const schema = new mongoose.Schema({
  bookingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true, unique: true },
  vendorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Vendor', required: true, index: true },
  hotelId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hotel', required: true },
  percent: { type: Number, required: true },
  source: { type: String, enum: ['platform_default', 'vendor_custom'], required: true },
  base: { type: Number, required: true },
  amount: { type: Number, required: true },       // platform commission
  vendorNet: { type: Number, required: true },    // base - commission
  reversedAmount: { type: Number, default: 0 },   // commission given back through refunds
  status: { type: String, enum: ['accrued', 'partially_reversed', 'reversed'], default: 'accrued' },
}, { timestamps: true });
schema.index({ createdAt: -1 });
export default mongoose.model('Commission', schema);
