import mongoose from 'mongoose';

// Singleton document (key = "platform"). Every business number that could change lives here, not in code.
// IMPORTANT: tax slabs and the platform fee are CONFIGURABLE DEFAULTS - confirm them with a tax adviser before launch.
const schema = new mongoose.Schema({
  key: { type: String, default: 'platform', unique: true },
  version: { type: Number, default: 1 },
  currency: { type: String, default: 'INR' },
  commissionDefaultPercent: { type: Number, default: 15, min: 0, max: 100 },
  platformFee: { type: Number, default: 0, min: 0 },          // retained for schema/backward compatibility; customer fees are always zero
  platformFeeTaxPercent: { type: Number, default: 0, min: 0, max: 100 },
  taxSlabs: { // slab chosen by the per-room per-night tariff; the last slab (no upTo) catches the rest
    type: [{ _id: false, upTo: Number, ratePercent: { type: Number, required: true } }],
    default: [{ upTo: 7500, ratePercent: 5 }, { ratePercent: 18 }],
  },
  taxLabel: { type: String, default: 'GST' },
  holdMinutes: { type: Number, default: 15, min: 3, max: 120 },
  settlementDelayDays: { type: Number, default: 1, min: 0, max: 30 }, // days after check-out before funds become payable
  minPayoutAmount: { type: Number, default: 1000, min: 1 },
  maxStayNights: { type: Number, default: 30 },
  maxAdvanceDays: { type: Number, default: 365 },
  maxRoomsPerBooking: { type: Number, default: 5 },
  inventoryHorizonDays: { type: Number, default: 365 },
  requireVerifiedContactToBook: { type: Boolean, default: true },
  reviewAutoApprove: { type: Boolean, default: false },
  reviewWindowDays: { type: Number, default: 90 },
  contact: { phone: String, email: String, address: String },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });
export default mongoose.model('Settings', schema);
