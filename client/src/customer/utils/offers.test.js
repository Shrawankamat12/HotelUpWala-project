import { describe, expect, it } from 'vitest';
import { partitionOffers } from './offers.js';

describe('partitionOffers', () => {
  it('suppresses only offers whose displayed percentages contradict the API value', () => {
    const offers = [
      { code: 'MATCH', discountType: 'percentage', value: 10, title: 'Flat 10% off', description: '10% off bookings' },
      { code: 'MISMATCH', discountType: 'percentage', value: 30.01, title: 'Weekend special', description: '20% off weekend stays' },
      { code: 'NO_PERCENT', discountType: 'percentage', value: 15, title: 'Welcome offer', description: 'For first bookings' },
      { code: 'FLAT', discountType: 'flat', value: 500, title: '₹500 off', description: 'Flat savings' },
    ];

    expect(partitionOffers(offers)).toEqual({
      visible: [offers[0], offers[2], offers[3]],
      suppressedCount: 1,
    });
  });

  it('leaves percentage text alone when the API value is unavailable', () => {
    const offers = [
      { code: 'UNKNOWN', discountType: 'percentage', title: 'Save 15%' },
      { code: 'EMPTY', discountType: 'percentage', value: '', title: 'Save 15%' },
    ];
    expect(partitionOffers(offers)).toEqual({ visible: offers, suppressedCount: 0 });
  });
});
