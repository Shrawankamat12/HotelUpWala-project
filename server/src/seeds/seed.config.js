/**
 * Seed configuration (DEVELOPMENT / DEMO DATA ONLY - the seed script refuses to run when NODE_ENV=production).
 * Public visibility is decided here explicitly, hotel by hotel, mirroring the original static site where hotel 13 was
 * "pending". Run `npm run seed -- --all-pending` to seed every property as pending (nothing publicly visible).
 */
export const SEED_CONFIG = {
  inventoryDays: 60,
  vendorApproval: { VEND001: 'approved', VEND002: 'approved', VEND003: 'approved', VEND004: 'approved', VEND005: 'approved', VEND006: 'approved' },
  hotelApproval: { 1: 'approved', 2: 'approved', 3: 'approved', 4: 'approved', 5: 'approved', 6: 'approved', 7: 'approved', 8: 'approved', 9: 'approved', 10: 'approved', 11: 'approved', 12: 'approved', 13: 'pending' },
};
