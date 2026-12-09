import { describe, expect, it } from 'vitest';
import { sortHomepagePropertyTypes } from './propertyTypeOrder.js';

describe('sortHomepagePropertyTypes', () => {
  it('uses the requested display order without changing API-provided card data', () => {
    const propertyTypes = [
      { type: 'Resort', name: 'Managed resort', hotels: 2 },
      { type: 'Boutique Hotel', name: 'Managed boutique', hotels: 3 },
      { type: 'Hotel', name: 'Managed hotel', hotels: 4 },
      { type: 'Budget Inn', name: 'Managed budget', hotels: 5 },
      { type: 'Homestay', name: 'Managed homestay', hotels: 6 },
      { type: 'Villa', name: 'Managed villa', hotels: 7 },
      { type: 'Hostel', name: 'Managed hostel', hotels: 8 },
      { type: 'Guest House', name: 'Managed guest house', hotels: 9 },
    ];

    const sorted = sortHomepagePropertyTypes(propertyTypes);

    expect(sorted.map(({ type }) => type)).toEqual([
      'Hotel',
      'Boutique Hotel',
      'Budget Inn',
      'Resort',
      'Homestay',
      'Villa',
      'Hostel',
      'Guest House',
    ]);
    expect(sorted[0]).toBe(propertyTypes[2]);
    expect(sorted[1]).toMatchObject({ name: 'Managed boutique', hotels: 3 });
  });

  it('retains unknown dynamic types after known types in their original order', () => {
    const extras = [{ type: 'Cabin' }, { type: 'Hotel' }, { type: 'Lodge' }];
    expect(sortHomepagePropertyTypes(extras).map(({ type }) => type))
      .toEqual(['Hotel', 'Cabin', 'Lodge']);
  });
});
