import { istInstant } from '../../../utils/dates.js';
import { round2 } from '../../../utils/money.js';

/**
 * Refund calculation from the policy SNAPSHOT stored on the booking (later policy edits never apply to it).
 * Rule semantics: "cancelled at least N hours before check-in => refund P% of the refundable amount".
 * The highest satisfied notice period wins; if no rule is satisfied the refund is 0%.
 * Refundable base excludes the platform fee unless the cancellation is not the guest's choice (fullRefund).
 */
export function computeRefund(booking, { now = new Date(), fullRefund = false, overridePercent } = {}) {
  const snap = booking.cancellationPolicySnapshot || {};
  const checkInAt = istInstant(booking.checkIn, snap.checkInTime || '14:00');
  const hoursBeforeCheckIn = Math.floor((checkInAt - now) / 3_600_000);
  const rules = [...(snap.rules || [])].sort((a, b) => b.hoursBeforeCheckIn - a.hoursBeforeCheckIn);
  let refundPercent = 0;
  if (fullRefund) refundPercent = 100;
  else if (overridePercent !== undefined) refundPercent = overridePercent;
  else { const r = rules.find((x) => hoursBeforeCheckIn >= x.hoursBeforeCheckIn); refundPercent = r ? r.refundPercent : 0; }

  const platformPart = round2((booking.platformFee || 0) + (booking.taxSnapshot?.platformFeeTax || 0));
  const refundableBase = fullRefund ? booking.totalAmount : round2(booking.totalAmount - platformPart);
  const refundAmount = round2((refundableBase * refundPercent) / 100);
  return { hoursBeforeCheckIn, refundPercent, refundAmount, penaltyAmount: round2(refundableBase - refundAmount), refundableBase, checkInAt, fullRefund };
}
export const hasCheckInPassed = (booking, now = new Date()) => istInstant(booking.checkIn, booking.cancellationPolicySnapshot?.checkInTime || '14:00') <= now;
