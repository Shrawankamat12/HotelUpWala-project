import mongoose from 'mongoose';
import { INVENTORY_STATUS } from '../constants/index.js';

/**
 * One document per room type per calendar night.
 * Invariant (maintained by atomic updates only):
 *   availableRooms = totalRooms - blockedRooms - reservedRooms - bookedRooms   (and every term >= 0)
 * reservedRooms = temporary holds (unpaid bookings); bookedRooms = committed (paid) bookings.
 */
const schema = new mongoose.Schema({
  hotelId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hotel', required: true },
  roomId: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', required: true },
  vendorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Vendor', required: true },
  date: { type: Date, required: true }, // 00:00 UTC of the stay night
  totalRooms: { type: Number, required: true, min: 0 },
  availableRooms: { type: Number, required: true, min: 0 },
  blockedRooms: { type: Number, default: 0, min: 0 },
  reservedRooms: { type: Number, default: 0, min: 0 },
  bookedRooms: { type: Number, default: 0, min: 0 },
  price: { type: Number, required: true, min: 0 },
  extraGuestPrice: { type: Number, default: 0, min: 0 },
  minNights: { type: Number, default: 1, min: 1 },
  status: { type: String, enum: Object.values(INVENTORY_STATUS), default: INVENTORY_STATUS.OPEN }, // closed = stop-sell
}, { timestamps: true });

schema.index({ roomId: 1, date: 1 }, { unique: true });
schema.index({ hotelId: 1, date: 1 });
schema.index({ vendorId: 1, date: 1 });
schema.index({ date: 1 });
schema.pre('validate', async function checkInvariant() {
  if (this.availableRooms !== this.totalRooms - this.blockedRooms - this.reservedRooms - this.bookedRooms) {
    this.invalidate('availableRooms', 'availableRooms must equal total - blocked - reserved - booked');
  }
});
export default mongoose.model('RoomInventory', schema);
