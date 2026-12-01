import { asyncHandler } from '../../../utils/asyncHandler.js';
import { ok, paginated } from '../../../utils/response.js';
import ApiError from '../../../utils/ApiError.js';
import { Booking, Hotel, RoomInventory, Commission, VendorLedger } from '../../../models/index.js';
import * as svc from '../services/booking.service.js';
import { vendorBookingView } from '../../../services/serializers.js';
import { escapeRegex } from '../../../utils/slug.js';
import { parseDateOnly, todayIST, addDays } from '../../../utils/dates.js';
import { round2 } from '../../../utils/money.js';
import { audit } from '../../audit/services/audit.service.js';

/** Object-level authorisation: the vendor id comes from the verified token (req.vendor), never from the request. */
const owned = async (req, id) => {
  const b = await Booking.findOne({ _id: id, vendorId: req.vendor._id });
  if (!b) throw ApiError.notFound('Booking not found', 'BOOKING_NOT_FOUND');
  return b;
};
const PAID_STATES = ['confirmed', 'pending', 'completed'];

export const list = asyncHandler(async (req, res) => {
  const { page, limit, status, hotelId, from, to, q, cancellationRequests } = req.valid.query;
  const f = { vendorId: req.vendor._id, bookingStatus: status ? status : { $nin: ['payment_pending', 'failed', 'expired'] } }; // unpaid checkouts are not the vendor's business
  if (hotelId) f.hotelId = hotelId;
  if (from || to) f.checkIn = { ...(from && { $gte: parseDateOnly(from) }), ...(to && { $lte: parseDateOnly(to) }) };
  if (cancellationRequests) f['cancellationRequest.status'] = 'requested';
  if (q) { const rx = { $regex: escapeRegex(q), $options: 'i' }; f.$or = [{ bookingNumber: rx }, { 'guestDetails.primary.name': rx }]; }
  const [items, total] = await Promise.all([Booking.find(f).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(), Booking.countDocuments(f)]);
  paginated(res, items.map(vendorBookingView), { page, limit, total });
});
export const detail = asyncHandler(async (req, res) => ok(res, vendorBookingView(await owned(req, req.valid.params.id))));
export const decide = (accept) => asyncHandler(async (req, res) => {
  const b = await owned(req, req.valid.params.id);
  const r = await svc.vendorDecide(b, req.user, accept, req.valid.body?.reason);
  await audit(req, { action: accept ? 'booking.vendor_accept' : 'booking.vendor_reject', entityType: 'Booking', entityId: b._id, summary: req.valid.body?.reason });
  ok(res, vendorBookingView(r.booking));
});
export const checkIn = asyncHandler(async (req, res) => ok(res, vendorBookingView(await svc.checkInGuest(await owned(req, req.valid.params.id), req.user))));
export const checkOut = asyncHandler(async (req, res) => ok(res, vendorBookingView(await svc.checkOutGuest(await owned(req, req.valid.params.id), req.user))));
export const noShow = asyncHandler(async (req, res) => { const r = await svc.markNoShow(await owned(req, req.valid.params.id), req.user); ok(res, vendorBookingView(r.booking)); });
/** Hotel-initiated cancellation: the guest is refunded in full (including platform fee) and the vendor earnings are reversed. */
export const cancel = asyncHandler(async (req, res) => {
  const b = await owned(req, req.valid.params.id);
  const r = await svc.cancelBooking(b._id, { user: req.user, mode: 'vendor' }, { reason: req.valid.body.reason, fullRefund: true });
  await audit(req, { action: 'booking.vendor_cancel', entityType: 'Booking', entityId: b._id, summary: req.valid.body.reason });
  ok(res, vendorBookingView(r.booking));
});

export const dashboard = asyncHandler(async (req, res) => {
  const vendorId = req.vendor._id; const today = todayIST(); const monthStart = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1));
  const nextMonth = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 1, 1));
  const [properties, totalBookings, checkIns, checkOuts, pending, avail, recent, monthly, cancelReq] = await Promise.all([
    Hotel.countDocuments({ vendorId, deletedAt: null }),
    Booking.countDocuments({ vendorId, bookingStatus: { $in: PAID_STATES } }),
    Booking.countDocuments({ vendorId, bookingStatus: 'confirmed', checkIn: today }),
    Booking.countDocuments({ vendorId, bookingStatus: 'confirmed', checkOut: today }),
    Booking.countDocuments({ vendorId, bookingStatus: 'pending' }),
    RoomInventory.aggregate([{ $match: { vendorId, date: today, status: 'open' } }, { $group: { _id: null, available: { $sum: '$availableRooms' }, total: { $sum: '$totalRooms' } } }]),
    Booking.find({ vendorId, bookingStatus: { $nin: ['payment_pending', 'failed', 'expired'] } }).sort({ createdAt: -1 }).limit(5).lean(),
    VendorLedger.aggregate([{ $match: { vendorId, type: 'booking_credit', createdAt: { $gte: monthStart, $lt: nextMonth } } }, { $group: { _id: null, gross: { $sum: '$grossAmount' }, commission: { $sum: '$commissionAmount' }, net: { $sum: '$pendingDelta' }, bookings: { $sum: 1 } } }]),
    Booking.countDocuments({ vendorId, 'cancellationRequest.status': 'requested' }),
  ]);
  ok(res, {
    totalProperties: properties, totalBookings, todaysCheckIns: checkIns, todaysCheckOuts: checkOuts, pendingBookings: pending, cancellationRequests: cancelReq,
    availableRoomsToday: avail[0]?.available ?? 0, totalRoomsToday: avail[0]?.total ?? 0,
    monthlyRevenue: { month: monthStart.toISOString().slice(0, 7), bookings: monthly[0]?.bookings ?? 0, grossBookingValue: round2(monthly[0]?.gross ?? 0), platformCommission: round2(monthly[0]?.commission ?? 0), netEarnings: round2(monthly[0]?.net ?? 0) },
    recentBookings: recent.map(vendorBookingView),
  });
});
export { Commission, addDays };
