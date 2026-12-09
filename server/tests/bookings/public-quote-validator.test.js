import { describe, expect, it } from 'vitest';
import { publicQuoteBody } from '../../src/modules/bookings/validators/booking.validator.js';

const valid = {
  hotelId: '507f1f77bcf86cd799439011',
  roomId: '507f1f77bcf86cd799439012',
  checkIn: '2030-05-10',
  checkOut: '2030-05-12',
  rooms: 1,
  adults: 2,
  children: 0,
};

describe('public booking quote validation', () => {
  it('accepts a valid stay and normalizes its guest allocation', () => {
    expect(publicQuoteBody.parse(valid)).toMatchObject({
      ...valid,
      roomGuests: [{ adults: 2, children: 0 }],
    });
  });

  it('rejects coupons and malformed or incomplete stay input', () => {
    expect(publicQuoteBody.safeParse({ ...valid, couponCode: 'PRIVATE' }).success).toBe(false);
    expect(publicQuoteBody.safeParse({ ...valid, checkOut: '2030/05/12' }).success).toBe(false);
    expect(publicQuoteBody.safeParse({ ...valid, rooms: 3 }).success).toBe(false);
    expect(publicQuoteBody.safeParse({ ...valid, hotelId: 'not-an-id' }).success).toBe(false);
  });
});
