import { describe, expect, it } from 'vitest';
import { hotelFrom } from './hotelResponse.js';

describe('hotelFrom', () => {
  it('unwraps the vendor API detail response while preserving its hotel record', () => {
    const hotel = { id: 'hotel-1', hotelName: 'The Willow House' };
    expect(hotelFrom({ hotel, rooms: [], approval: { status: 'draft' } })).toBe(hotel);
  });

  it('unwraps the standard API data envelope', () => {
    const hotel = { id: 'hotel-1', hotelName: 'The Willow House' };
    expect(hotelFrom({ data: { hotel, rooms: [] } })).toBe(hotel);
  });

  it('continues to accept a flat hotel record', () => {
    const hotel = { id: 'hotel-1', hotelName: 'The Willow House' };
    expect(hotelFrom(hotel)).toBe(hotel);
  });
});
