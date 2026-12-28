import crypto from 'node:crypto';
import { Hotel } from '../../../models/index.js';
import ApiError from '../../../utils/ApiError.js';

const normalizeIdentityPart = (value) => String(value || '')
  .normalize('NFKD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .replace(/[^a-z0-9]/g, '');

export function propertyIdentityKey(property) {
  const identity = [
    property.hotelName,
    property.address?.line1,
    property.city,
    property.state,
  ].map(normalizeIdentityPart).join('|');
  return crypto.createHash('sha256').update(identity).digest('hex');
}

export async function assertUniqueProperty(property, excludeId) {
  const candidates = await Hotel.find({
    cityKey: String(property.city || '').trim().toLowerCase(),
    deletedAt: null,
    ...(excludeId ? { _id: { $ne: excludeId } } : {}),
  }).select('hotelName address city state postalCode identityKey').lean();
  const key = propertyIdentityKey(property);
  if (candidates.some((candidate) => (candidate.identityKey || propertyIdentityKey(candidate)) === key)) {
    throw ApiError.conflict('A property with the same name and address is already registered', 'DUPLICATE_PROPERTY');
  }
  return key;
}
