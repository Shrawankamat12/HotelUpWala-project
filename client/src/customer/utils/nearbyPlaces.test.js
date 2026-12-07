import { describe, expect, it } from 'vitest';
import { haversineKm, categoryForTags, formatDistance } from './nearbyPlaces.js';

describe('nearby places utilities', () => {
  it('calculates Haversine distance and applies a strict boundary', () => {
    const hotel = { latitude: 28.6139, longitude: 77.2090 };
    expect(haversineKm(hotel, hotel)).toBe(0);
    expect(haversineKm(hotel, { latitude: 28.6139, longitude: 77.2990 })).toBeLessThan(10);
  });

  it('maps Overpass tags into customer categories', () => {
    expect(categoryForTags({ office: 'company' })).toBe('business');
    expect(categoryForTags({ amenity: 'exhibition_centre' })).toBe('events');
    expect(categoryForTags({ shop: 'supermarket' })).toBe('shopping');
    expect(categoryForTags({ railway: 'station' })).toBe('transport');
    expect(categoryForTags({ amenity: 'hospital' })).toBe('hospitals');
    expect(categoryForTags({ amenity: 'college' })).toBe('education');
    expect(categoryForTags({ tourism: 'museum' })).toBe('attractions');
  });

  it('formats approximate distances for readable cards', () => {
    expect(formatDistance(0.45)).toBe('450 m');
    expect(formatDistance(1.2)).toBe('1.2 km');
  });
});
