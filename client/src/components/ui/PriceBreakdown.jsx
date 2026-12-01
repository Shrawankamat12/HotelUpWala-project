import { inr } from '../../utils/format.js';

export default function PriceBreakdown({ quote }) {
  if (!quote) return null;
  const roomCharges = quote.roomCharges ?? quote.subtotal ?? 0;
  const extraGuest = quote.extraGuestCharges ?? 0;
  const discount = quote.discount ?? 0;
  const taxes = quote.taxes ?? 0;
  const platformFee = quote.platformFee ?? 0;
  const total = quote.totalAmount ?? 0;

  return (
    <div className="space-y-2 text-sm">
      <div className="flex justify-between">
        <span>
          Room charges ({quote.rooms || quote.roomQuantity || 1} room × {quote.nights || 1} night)
        </span>
        <span className="font-medium text-navy">{inr(roomCharges)}</span>
      </div>
      {extraGuest > 0 && (
        <div className="flex justify-between">
          <span>Extra guest charges</span>
          <span className="font-medium text-navy">{inr(extraGuest)}</span>
        </div>
      )}
      {discount > 0 && (
        <div className="flex justify-between text-emerald-700">
          <span>
            Coupon discount {quote.coupon?.code ? `(${quote.coupon.code})` : ''}
          </span>
          <span className="font-semibold">-{inr(discount)}</span>
        </div>
      )}
      <div className="flex justify-between">
        <span>Taxes & GST</span>
        <span className="font-medium text-navy">{inr(taxes)}</span>
      </div>
      <div className="flex justify-between">
        <span>Platform fee</span>
        <span className="font-medium text-navy">{inr(platformFee)}</span>
      </div>
      <div className="flex justify-between items-center pt-3 mt-2 border-t border-slate-200 text-base font-bold text-navy">
        <span>Total Payable</span>
        <span className="text-xl">{inr(total)}</span>
      </div>
    </div>
  );
}
