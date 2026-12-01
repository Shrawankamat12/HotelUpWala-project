import mongoose from 'mongoose';
import { REFUND_STATUS } from '../constants/index.js';

const schema = new mongoose.Schema({
  bookingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true, index: true },
  paymentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment', required: true },
  customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  vendorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Vendor', required: true },
  amount: { type: Number, required: true, min: 0 },
  amountPaise: { type: Number, required: true },
  refundPercent: Number,
  reason: { type: String, required: true },
  type: { type: String, enum: ['cancellation', 'vendor_rejected', 'late_payment_no_inventory', 'admin_manual'], default: 'cancellation' },
  status: { type: String, enum: Object.values(REFUND_STATUS), default: REFUND_STATUS.PENDING },
  gatewayRefundId: String,
  initiatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  processedAt: Date,
  failureReason: String,
  attempts: { type: Number, default: 0 },
  idempotencyKey: { type: String, required: true, unique: true }, // e.g. refund:<bookingId>:<type> so retries never double-refund
}, { timestamps: true });
schema.index({ status: 1, createdAt: -1 });
schema.index({ gatewayRefundId: 1 }, { unique: true, partialFilterExpression: { gatewayRefundId: { $type: 'string' } } });
export default mongoose.model('Refund', schema);
