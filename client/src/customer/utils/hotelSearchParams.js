import { PROPERTY_TYPES } from '../../utils/constants.js';

export const HOTEL_SEARCH_QUERY_KEYS = [
  'city',
  'q',
  'checkIn',
  'checkOut',
  'adults',
  'children',
  'rooms',
  'roomGuests',
  'propertyType',
  'sort',
  'page',
  'limit',
];

export function sanitizeHotelSearchParams(input) {
  const values = input instanceof URLSearchParams
    ? Object.fromEntries(input.entries())
    : input || {};

  return Object.fromEntries(
    HOTEL_SEARCH_QUERY_KEYS
      .filter((key) => values[key] !== undefined && values[key] !== null && values[key] !== '')
      .filter((key) => key !== 'propertyType' || PROPERTY_TYPES.includes(values[key]))
      .map((key) => [key, values[key]]),
  );
}
