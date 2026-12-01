import { round2 } from '../../../utils/money.js';

export function taxRateFor(tariffPerRoomNight, slabs) {
  for (const s of slabs) if (s.upTo === undefined || s.upTo === null || tariffPerRoomNight <= s.upTo) return s.ratePercent;
  return slabs.at(-1)?.ratePercent ?? 0;
}

/**
 * The single source of truth for money. Never trust any amount from a client.
 *  rows      - RoomInventory rows for each night (date-wise price + extraGuestPrice)
 *  discount  - already-evaluated coupon discount on the subtotal (0 if none)
 * Commission base = subtotal minus vendor-funded discount (platform-funded discounts do not reduce the vendor's base).
 * Taxes are charged per night on the discounted tariff using the configurable slabs in Settings.
 */
export function computeQuote({ rows, qty, adults, children, room, settings, discount = 0, couponFundedBy = 'platform', commissionPercent, commissionSource }) {
  const guests = adults + children;
  const included = (room.baseOccupancy || 1) * qty;
  const extraGuests = Math.max(0, guests - included);
  const nightly = rows.map((r) => ({ date: r.date, price: r.price, extraGuestCharge: round2(extraGuests * (r.extraGuestPrice || 0)) }));
  const gross = nightly.map((n) => round2(n.price * qty + n.extraGuestCharge));
  const roomCharges = round2(rows.reduce((s, r) => s + r.price * qty, 0));
  const extraGuestCharges = round2(nightly.reduce((s, n) => s + n.extraGuestCharge, 0));
  const subtotal = round2(gross.reduce((s, g) => s + g, 0));
  const disc = round2(Math.min(discount, subtotal));

  // spread the discount across nights proportionally (last night takes the rounding remainder)
  let allocated = 0;
  const perNight = gross.map((g, i) => {
    const share = i === gross.length - 1 ? round2(disc - allocated) : round2(subtotal ? (disc * g) / subtotal : 0);
    allocated = round2(allocated + share);
    const taxable = round2(g - share);
    const ratePercent = taxRateFor(taxable / qty, settings.taxSlabs);
    return { date: nightly[i].date, taxableAmount: taxable, ratePercent, amount: round2((taxable * ratePercent) / 100) };
  });
  const roomTax = round2(perNight.reduce((s, n) => s + n.amount, 0));
  const platformFee = round2(settings.platformFee || 0);
  const platformFeeTax = round2((platformFee * (settings.platformFeeTaxPercent || 0)) / 100);
  const taxes = round2(roomTax + platformFeeTax);
  const totalAmount = round2(subtotal - disc + taxes + platformFee);

  const commissionBase = round2(couponFundedBy === 'vendor' ? subtotal - disc : subtotal);
  const commissionAmount = round2((commissionBase * commissionPercent) / 100);
  return {
    nights: rows.length, extraGuests, nightly, roomCharges, extraGuestCharges, subtotal, discount: disc, taxes, platformFee, totalAmount,
    tax: { ruleDescription: `${settings.taxLabel} by per-room nightly tariff slabs`, perNight, totalTax: taxes, roomTax, platformFeeTax, configVersion: settings.version },
    commission: { percent: commissionPercent, source: commissionSource, base: commissionBase, amount: commissionAmount, vendorNet: round2(commissionBase - commissionAmount) },
  };
}

export function commissionFor(vendor, settings) {
  return vendor?.commission?.mode === 'custom' && typeof vendor.commission.percent === 'number'
    ? { percent: vendor.commission.percent, source: 'vendor_custom' }
    : { percent: settings.commissionDefaultPercent, source: 'platform_default' };
}
