import { istInstant } from '../../../utils/dates.js';
import { round2 } from '../../../utils/money.js';

/**
 * Platform-wide policy for NEW bookings: free until 24 hours before check-in, then one night's room
 * tariff is charged (also for a no-show). Rooms or hotels marked non-refundable stay non-refundable.
 */
export function standardPolicy(policy) {
  if (policy?.type === 'non_refundable') {
    return {
      type: 'non_refundable',
      rules: [{ hoursBeforeCheckIn: 0, refundPercent: 0 }],
      description: 'Non-refundable booking: cancellation does not give a refund.',
    };
  }
  return {
    type: 'free',
    rules: [{ hoursBeforeCheckIn: 24, refundPercent: 100 }, { hoursBeforeCheckIn: 0, refundPercent: 0 }],
    description: "Free cancellation up to 24 hours before check-in. After that, or for a no-show, one night's room tariff is charged and the rest is refunded.",
    oneNightFee: true,
  };
}

// One night's room tariff for every room booked, never more than the amount paid.
function oneNightTariff(booking) {
  const price = booking.priceSnapshot?.nightly?.[0]?.price;
  const fee = price ? price * (booking.roomQuantity || 1) : booking.totalAmount / (booking.nights || 1);
  return Math.min(round2(fee), round2(booking.totalAmount));
}

/**
 * Refund calculation from the policy SNAPSHOT stored on the booking (later policy edits never apply to it).
 * Rule semantics: "cancelled at least N hours before check-in => refund P% of the refundable amount".
 * The highest satisfied notice period wins; if no rule is satisfied the refund is 0%.
 * Refundable base is the captured booking total; there is no customer platform fee.
 */
export function computeRefund(booking, { now = new Date(), fullRefund = false, overridePercent, noShow = false } = {}) {
  const snap = booking.cancellationPolicySnapshot || {};
  const checkInAt = istInstant(booking.checkIn, snap.checkInTime || '14:00');
  const hoursBeforeCheckIn = Math.floor((checkInAt - now) / 3_600_000);
  const rules = [...(snap.rules || [])].sort((a, b) => b.hoursBeforeCheckIn - a.hoursBeforeCheckIn);
  let refundPercent = 0;
  if (fullRefund) refundPercent = 100;
  else if (overridePercent !== undefined) refundPercent = overridePercent;
  else { const r = rules.find((x) => hoursBeforeCheckIn >= x.hoursBeforeCheckIn); refundPercent = r ? r.refundPercent : 0; }

  const refundableBase = round2(booking.totalAmount);
  let refundAmount = round2((refundableBase * refundPercent) / 100);

  const automatic = !fullRefund && overridePercent === undefined;
  if (automatic && snap.oneNightFee && (noShow || refundPercent < 100)) {
    refundAmount = round2(refundableBase - oneNightTariff(booking));
    refundPercent = refundableBase ? round2((refundAmount / refundableBase) * 100) : 0;
  } else if (noShow) {
    refundAmount = 0; // bookings made under the older policies keep their original terms
    refundPercent = 0;
  }
  return { hoursBeforeCheckIn, refundPercent, refundAmount, penaltyAmount: round2(refundableBase - refundAmount), refundableBase, checkInAt, fullRefund };
}
export const hasCheckInPassed = (booking, now = new Date()) => istInstant(booking.checkIn, booking.cancellationPolicySnapshot?.checkInTime || '14:00') <= now;