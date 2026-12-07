import { Refund, Payment, Booking } from '../../../models/index.js';
import { getGateway } from '../providers/index.js';
import ApiError from '../../../utils/ApiError.js';
import { toPaise, round2 } from '../../../utils/money.js';
import { REFUND_STATUS, BOOKING_STATUS, PAYMENT_STATUS, PAYMENT_TXN_STATUS } from '../../../constants/index.js';
import { notify, notifyAdmins } from '../../notifications/services/notification.service.js';
import { sendMail } from '../../../services/emailService.js';
import { decisionEmail } from '../../../templates/email.js';
import logger from '../../../config/logger.js';

/** Creates the refund record (idempotent per booking+type). Money moves only in processRefund(). */
export async function createRefund({ booking, payment, amount, percent, reason, type = 'cancellation', initiatedBy, session }) {
  const key = `refund:${booking._id}:${type}`;
  const existing = await Refund.findOne({ idempotencyKey: key }).session(session || null);
  if (existing) return existing;
  const pay = payment || await Payment.findOne({ bookingId: booking._id, status: PAYMENT_TXN_STATUS.CAPTURED }).session(session || null);
  if (!pay) throw ApiError.unprocessable('No captured payment found for this booking', 'NO_CAPTURED_PAYMENT');
  const refundable = round2(pay.amount - (pay.refundedAmount || 0));
  const amt = round2(Math.min(amount, refundable));
  if (amt <= 0) throw ApiError.unprocessable('Nothing left to refund', 'NOTHING_TO_REFUND');
  const [r] = await Refund.create([{ bookingId: booking._id, paymentId: pay._id, customerId: booking.customerId, vendorId: booking.vendorId, amount: amt, amountPaise: toPaise(amt), refundPercent: percent, reason, type, initiatedBy, idempotencyKey: key }], { session });
  return r;
}

/** Calls the gateway. Safe to call repeatedly (retry job / admin button): processed refunds are never re-sent. */
export async function processRefund(refundId) {
  const claimed = await Refund.findOneAndUpdate({ _id: refundId, status: { $in: [REFUND_STATUS.PENDING, REFUND_STATUS.FAILED] } }, { $set: { status: REFUND_STATUS.PROCESSING }, $inc: { attempts: 1 } }, { returnDocument: 'after' });
  if (!claimed) return Refund.findById(refundId); // already processing / processed
  const payment = await Payment.findById(claimed.paymentId);
  try {
    if (!payment?.gatewayPaymentId) throw new Error('payment has no gateway payment id');
    const g = await getGateway().refund(payment.gatewayPaymentId, { amountPaise: claimed.amountPaise, receipt: claimed.idempotencyKey.slice(0, 40), notes: { bookingId: String(claimed.bookingId), reason: claimed.reason.slice(0, 100) } });
    if (g.status === 'processed') return await markRefundProcessed(claimed._id, g.id);
    return await Refund.findOneAndUpdate(
      { _id: claimed._id },
      { $set: { status: REFUND_STATUS.PROCESSING, gatewayRefundId: g.id, failureReason: undefined } },
      { returnDocument: 'after' },
    );
  } catch (e) {
    logger.warn(`Refund ${claimed._id} failed: ${e.message}`);
    const r = await Refund.findOneAndUpdate({ _id: claimed._id }, { $set: { status: REFUND_STATUS.FAILED, failureReason: String(e.message).slice(0, 300) } }, { returnDocument: 'after' });
    await Booking.updateOne({ _id: claimed.bookingId }, { $set: { refundStatus: 'failed' } });
    await notifyAdmins({ type: 'refund_failed', title: 'Refund failed', message: `Refund of ₹${claimed.amount} failed: ${e.message}`, data: { refundId: claimed._id, bookingId: claimed.bookingId } });
    return r;
  }
}

/** Idempotent success handler (used by processRefund and by the refund.processed webhook). */
export async function markRefundProcessed(refundId, gatewayRefundId) {
  const r = await Refund.findOneAndUpdate({ _id: refundId, status: { $ne: REFUND_STATUS.PROCESSED } }, { $set: { status: REFUND_STATUS.PROCESSED, gatewayRefundId, processedAt: new Date(), failureReason: undefined } }, { returnDocument: 'after' });
  if (!r) return Refund.findById(refundId); // already processed (duplicate delivery)
  const payment = await Payment.findOneAndUpdate({ _id: r.paymentId }, { $inc: { refundedAmount: r.amount } }, { returnDocument: 'after' });
  const full = payment && round2(payment.refundedAmount) >= round2(payment.amount);
  if (payment && full) await Payment.updateOne({ _id: payment._id }, { $set: { status: PAYMENT_TXN_STATUS.REFUNDED } });
  const set = { refundStatus: 'processed', paymentStatus: full ? PAYMENT_STATUS.REFUNDED : PAYMENT_STATUS.PARTIALLY_REFUNDED };
  const b = await Booking.findOneAndUpdate({ _id: r.bookingId, bookingStatus: BOOKING_STATUS.REFUND_PENDING }, { $set: { ...set, bookingStatus: BOOKING_STATUS.REFUNDED }, $push: { statusHistory: { from: BOOKING_STATUS.REFUND_PENDING, to: BOOKING_STATUS.REFUNDED, at: new Date(), reason: 'refund processed' } } }, { returnDocument: 'after' })
    || await Booking.findOneAndUpdate({ _id: r.bookingId }, { $set: set }, { returnDocument: 'after' });
  if (b) {
    const msg = `₹${r.amount} has been refunded to your original payment method for booking ${b.bookingNumber}. It can take 5-7 working days to reflect.`;
    await notify(b.customerId, { type: 'refund_processed', title: 'Refund processed', message: msg, data: { bookingId: b._id, refundId: r._id }, email: (u) => decisionEmail({ name: u.name, subject: `Refund processed - ${b.bookingNumber}`, message: msg }) });
  }
  return r;
}

export async function markRefundFailed(refundId, reason) {
  return Refund.findOneAndUpdate({ _id: refundId, status: { $in: [REFUND_STATUS.PROCESSING, REFUND_STATUS.PENDING] } }, { $set: { status: REFUND_STATUS.FAILED, failureReason: reason } }, { returnDocument: 'after' });
}

/** Retry job: refunds stuck in pending/failed (bounded attempts). */
export async function retryPendingRefunds({ maxAttempts = 5, limit = 50 } = {}) {
  const list = await Refund.find({ status: { $in: [REFUND_STATUS.PENDING, REFUND_STATUS.FAILED] }, attempts: { $lt: maxAttempts }, updatedAt: { $lt: new Date(Date.now() - 60_000) } }).limit(limit).select('_id').lean();
  let ok = 0;
  for (const r of list) { const x = await processRefund(r._id); if (x?.status === REFUND_STATUS.PROCESSED) ok += 1; }
  return { tried: list.length, processed: ok };
}
export { sendMail };
