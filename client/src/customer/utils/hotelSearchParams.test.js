import { describe, expect, it } from 'vitest';
import { sanitizeHotelSearchParams } from './hotelSearchParams.js';

describe('sanitizeHotelSearchParams', () => {
  it('keeps supported search parameters and strips legacy filters', () => {
    const result = sanitizeHotelSearchParams(new URLSearchParams({
      city: 'Jaipur',
      q: 'heritage',
      checkIn: '2026-12-10',
      checkOut: '2026-12-12',
      adults: '2',
      children: '1',
      rooms: '1',
      roomGuests: '[{"adults":2,"children":1}]',
      propertyType: 'Boutique Hotel',
      sort: 'rating',
      page: '2',
      limit: '12',
      minPrice: '1000',
      stars: '5',
      amenities: 'pool',
      freeCancellation: 'true',
    }));

    expect(result).toEqual({
      city: 'Jaipur',
      q: 'heritage',
      checkIn: '2026-12-10',
      checkOut: '2026-12-12',
      adults: '2',
      children: '1',
      rooms: '1',
      roomGuests: '[{"adults":2,"children":1}]',
      propertyType: 'Boutique Hotel',
      sort: 'rating',
      page: '2',
      limit: '12',
    });
  });

  it('rejects property types outside the existing selector options', () => {
    expect(sanitizeHotelSearchParams({ propertyType: 'Cabin', city: 'Goa' })).toEqual({ city: 'Goa' });
  });
});
