import { asyncHandler } from '../../../utils/asyncHandler.js';
import { ok, created, paginated } from '../../../utils/response.js';
import ApiError from '../../../utils/ApiError.js';
import { Booking } from '../../../models/index.js';
import * as svc from '../services/booking.service.js';
import * as pay from '../../payments/services/payment.service.js';
import { customerBookingView, invoiceView } from '../../../services/serializers.js';
import { getPagination } from '../../../utils/pagination.js';
import { todayIST } from '../../../utils/dates.js';
import { idempotencyHeader } from '../validators/booking.validator.js';
import { audit } from '../../audit/services/audit.service.js';
import { logPaymentSetupFailure } from '../../payments/paymentDiagnostics.js';

/** Object-level authorisation: a customer only ever loads bookings through their own id. */
const mine = async (req, id) => {
  const b = await Booking.findOne({ _id: id, customerId: req.user._id });
  if (!b) throw ApiError.notFound('Booking not found', 'BOOKING_NOT_FOUND');
  return b;
};

export const quote = asyncHandler(async (req, res) => ok(res, svc.publicQuote(await svc.buildQuote(req.user, req.valid.body))));
export const publicQuote = asyncHandler(async (req, res) => ok(res, svc.publicQuote(await svc.buildQuote(null, req.valid.body))));
export const validateCoupon = asyncHandler(async (req, res) => {
  const ctx = await svc.buildQuote(req.user, { ...req.valid.body, couponCode: req.valid.body.couponCode });
  if (!ctx.coupon) throw ApiError.badRequest('couponCode is required', 'COUPON_REQUIRED');
  ok(res, { valid: true, code: ctx.coupon.code, discount: ctx.quote.discount, totalAmount: ctx.quote.totalAmount, title: ctx.coupon.title });
});

/** POST /bookings - creates the hold + booking + gateway order in one call. Send an Idempotency-Key header so retries cannot duplicate. */
export const create = asyncHandler(async (req, res) => {
  const keyRaw = req.get('idempotency-key');
  const key = keyRaw ? idempotencyHeader.parse(keyRaw) : undefined;
  const { booking, duplicate, quote: q } = await svc.createBooking(req.user, req.valid.body, key);
  let order = null;
  try { order = await pay.createOrderForBooking(booking); } catch (e) {
    if (!duplicate) await svc.cancelBooking(booking._id, { user: req.user, mode: 'customer' }, { reason: 'Payment could not be initiated' }).catch(() => {});
    if (e.isOperational) throw e;
    logPaymentSetupFailure('booking_create', e);
    throw new ApiError(500, 'Payment could not be initialized. Please try again.', 'PAYMENT_SETUP_FAILED');
  }
  (duplicate ? ok : created)(res, { booking: customerBookingView(booking), payment: order, quote: q, duplicate });
});

export const list = asyncHandler(async (req, res) => {
  const { status, page, limit } = req.valid.query; const { skip } = getPagination({ page, limit });
  const today = todayIST();
  const f = { customerId: req.user._id, bookingStatus: { $nin: ['failed', 'expired'] } };
  if (status === 'upcoming') Object.assign(f, { bookingStatus: { $in: ['confirmed', 'pending'] }, checkOut: { $gt: today } });
  else if (status === 'completed') f.$or = [{ bookingStatus: 'completed' }, { bookingStatus: 'confirmed', checkOut: { $lte: today } }];
  else if (status === 'cancelled') f.bookingStatus = { $in: ['cancelled', 'refund_pending', 'refunded'] };
  else if (status === 'pending_payment') f.bookingStatus = 'payment_pending';
  const [items, total] = await Promise.all([Booking.find(f).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(), Booking.countDocuments(f)]);
  paginated(res, items.map(customerBookingView), { page, limit, total });
});
export const detail = asyncHandler(async (req, res) => ok(res, customerBookingView(await mine(req, req.valid.params.id))));
export const cancellationPreview = asyncHandler(async (req, res) => ok(res, await svc.previewCancellation(await mine(req, req.valid.params.id))));
export const cancel = asyncHandler(async (req, res) => {
  const b = await mine(req, req.valid.params.id);
  const r = await svc.cancelBooking(b._id, { user: req.user, mode: 'customer' }, { reason: req.valid.body.reason });
  ok(res, { booking: customerBookingView(r.booking), refund: r.refund && { amount: r.refund.amount, status: r.refund.status, percent: r.refund.refundPercent } });
});
export const requestCancel = asyncHandler(async (req, res) => {
  const b = await mine(req, req.valid.params.id);
  ok(res, customerBookingView(await svc.requestCancellation(b, req.user._id, req.valid.body.reason)));
});
export const invoice = asyncHandler(async (req, res) => {
  const b = await mine(req, req.valid.params.id);
  if (!b.invoice?.number) throw ApiError.conflict('An invoice is issued once the booking is confirmed', 'NO_INVOICE');
  ok(res, invoiceView(b));
});

// ---------------- payments ----------------
export const createOrder = asyncHandler(async (req, res) => ok(res, await pay.createOrderForBooking(await mine(req, req.valid.body.bookingId))));
export const verify = asyncHandler(async (req, res) => {
  const b = req.valid.body;
  const r = await pay.verifyPayment(req.user, { orderId: b.razorpay_order_id, paymentId: b.razorpay_payment_id, signature: b.razorpay_signature });
  ok(res, { booking: customerBookingView(r.booking), alreadyProcessed: r.already, note: r.late === 'refunded' ? 'Your payment arrived after the hold expired and is being refunded.' : undefined });
});
export const reportFailure = asyncHandler(async (req, res) => ok(res, await pay.reportFailure(req.user, req.valid.body)));
export const mockCheckout = asyncHandler(async (req, res) => ok(res, await pay.simulateMockCheckout(req.user, req.valid.body)));
/** Called by Razorpay. Authenticity = HMAC signature over the raw body; no user session. */
export const webhook = asyncHandler(async (req, res) => {
  const r = await pay.handleWebhook(req.rawBody, req.get('x-razorpay-signature'), req.get('x-razorpay-event-id'));
  res.status(200).json({ success: true, data: r });
});
export { audit };
