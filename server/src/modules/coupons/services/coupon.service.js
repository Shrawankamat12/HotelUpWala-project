import { Coupon, CouponRedemption, CouponUserCounter, Booking } from '../../../models/index.js';
import ApiError from '../../../utils/ApiError.js';
import { round2 } from '../../../utils/money.js';
import { isWeekendNight } from '../../../utils/dates.js';

const bad = (reason, code = 'COUPON_INVALID') => ApiError.unprocessable(reason, code, { reason });

/** Read-only eligibility + discount calculation. Final limits are enforced atomically in reserveCoupon(). */
export async function evaluateCoupon({ code, userId, hotel, nights, subtotal, now = new Date() }) {
  const coupon = await Coupon.findOne({ code: String(code).trim().toUpperCase() });
  if (!coupon || !coupon.active) throw bad('This coupon code is not valid');
  if (coupon.validFrom && coupon.validFrom > now) throw bad('This coupon is not active yet');
  if (coupon.validTill && coupon.validTill < now) throw bad('This coupon has expired');
  if (subtotal < coupon.minBookingAmount) throw bad(`Minimum booking amount for this coupon is ₹${coupon.minBookingAmount}`, 'COUPON_MIN_AMOUNT');
  if (coupon.applicableHotels?.length && !coupon.applicableHotels.some((h) => String(h) === String(hotel._id))) throw bad('This coupon is not valid for this hotel');
  if (coupon.applicableCities?.length && !coupon.applicableCities.map((c) => c.toLowerCase()).includes(hotel.cityKey)) throw bad('This coupon is not valid in this city');
  if (coupon.weekendOnly && !nights.some(isWeekendNight)) throw bad('This coupon is valid only for stays that include a Friday or Saturday night');
  if (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit) throw bad('This coupon has reached its usage limit', 'COUPON_LIMIT_REACHED');
  if (coupon.firstBookingOnly && await Booking.exists({ customerId: userId, bookingStatus: { $nin: ['failed', 'expired'] } })) throw bad('This coupon is only for your first booking');
  const used = await CouponUserCounter.findOne({ couponId: coupon._id, userId }).lean();
  if ((used?.count || 0) >= coupon.perUserLimit) throw bad('You have already used this coupon the maximum number of times', 'COUPON_LIMIT_REACHED');
  let discount = coupon.discountType === 'percentage' ? (subtotal * coupon.value) / 100 : coupon.value;
  if (coupon.maxDiscount) discount = Math.min(discount, coupon.maxDiscount);
  discount = round2(Math.min(discount, subtotal));
  return { coupon, discount };
}

/** Atomic reservation: total and per-user limits cannot be exceeded even under concurrent requests. */
export async function reserveCoupon({ coupon, userId, bookingId, discount, session }) {
  const bumped = await Coupon.updateOne(
    { _id: coupon._id, active: true, $expr: { $or: [{ $eq: [{ $ifNull: ['$usageLimit', null] }, null] }, { $lt: ['$usedCount', '$usageLimit'] }] } },
    { $inc: { usedCount: 1 } }, { session });
  if (bumped.modifiedCount !== 1) throw bad('This coupon has reached its usage limit', 'COUPON_LIMIT_REACHED');
  try {
    await CouponUserCounter.updateOne({ couponId: coupon._id, userId, count: { $lt: coupon.perUserLimit } }, { $inc: { count: 1 } }, { upsert: true, session });
  } catch (e) {
    if (e.code === 11000) {
      if (!session) await Coupon.updateOne({ _id: coupon._id }, { $inc: { usedCount: -1 } }); // standalone: undo our own increment
      throw bad('You have already used this coupon the maximum number of times', 'COUPON_LIMIT_REACHED');
    }
    throw e;
  }
  await CouponRedemption.create([{ couponId: coupon._id, userId, bookingId, discountAmount: discount, status: 'reserved' }], { session });
}

/** Give the coupon back (checkout abandoned / hold expired / payment never completed). */
export async function releaseCoupon(bookingId, { session } = {}) {
  const red = await CouponRedemption.findOneAndUpdate({ bookingId, status: 'reserved' }, { $set: { status: 'released' } }, { session, returnDocument: 'before' });
  if (!red) return false;
  await Coupon.updateOne({ _id: red.couponId, usedCount: { $gt: 0 } }, { $inc: { usedCount: -1 } }, { session });
  await CouponUserCounter.updateOne({ couponId: red.couponId, userId: red.userId, count: { $gt: 0 } }, { $inc: { count: -1 } }, { session });
  return true;
}
export const markCouponApplied = (bookingId, { session } = {}) => CouponRedemption.updateOne({ bookingId, status: 'reserved' }, { $set: { status: 'applied' } }, { session });
