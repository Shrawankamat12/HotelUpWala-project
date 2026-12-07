import { describe, expect, it } from 'vitest';
import { computeQuote } from '../src/modules/bookings/services/pricing.service.js';

describe('HotelUpWala platform fee protection', () => {
  it('always returns zero platform fee and excludes it from the payable total', () => {
    const settings = {
      platformFee: 99,
      platformFeeTaxPercent: 18,
      taxSlabs: [{ upTo: 7500, ratePercent: 5 }],
      taxLabel: 'GST',
      version: 1,
    };
    const quote = computeQuote({
      rows: [{ date: new Date('2026-12-10'), price: 5000, extraGuestPrice: 0 }],
      qty: 1,
      adults: 2,
      children: 0,
      room: { baseOccupancy: 2 },
      settings,
      commissionPercent: 15,
      commissionSource: 'platform_default',
    });

    expect(quote.platformFee).toBe(0);
    expect(quote.tax.platformFeeTax).toBe(0);
    expect(quote.taxes).toBe(250);
    expect(quote.totalAmount).toBe(5250);
  });

  it('keeps tax and room charge calculations while removing the fee', () => {
    const quote = computeQuote({
      rows: [
        { date: new Date('2026-12-10'), price: 8000, extraGuestPrice: 500 },
        { date: new Date('2026-12-11'), price: 8000, extraGuestPrice: 500 },
      ],
      qty: 1,
      adults: 3,
      children: 0,
      room: { baseOccupancy: 2 },
      settings: { platformFee: 99, platformFeeTaxPercent: 18, taxSlabs: [{ upTo: 7500, ratePercent: 5 }, { ratePercent: 18 }], taxLabel: 'GST', version: 1 },
      discount: 1000,
      commissionPercent: 15,
      commissionSource: 'platform_default',
    });

    expect(quote.platformFee).toBe(0);
    expect(quote.discount).toBe(1000);
    expect(quote.totalAmount).toBe(quote.subtotal - quote.discount + quote.taxes);
  });
});
