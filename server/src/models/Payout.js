import mongoose from 'mongoose';
import { PAYOUT_STATUS } from '../constants/index.js';
const schema = new mongoose.Schema({
  payoutNumber: { type: String, required: true, unique: true },
  vendorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Vendor', required: true, index: true },
  amount: { type: Number, required: true, min: 1 },
  status: { type: String, enum: Object.values(PAYOUT_STATUS), default: PAYOUT_STATUS.REQUESTED },
  requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  requestNote: String,
  bankSnapshot: { accountHolderName: String, accountLast4: String, bankName: String, ifscLast4: String },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  reviewedAt: Date,
  rejectionReason: String,
  paidAt: Date,
  paymentReference: String, // UTR / bank transaction reference recorded by the admin
  paymentMode: { type: String, enum: ['bank_transfer', 'upi', 'cheque', 'other'] },
  adminNote: String,
}, { timestamps: true });
schema.index({ status: 1, createdAt: -1 });
export default mongoose.model('Payout', schema);
