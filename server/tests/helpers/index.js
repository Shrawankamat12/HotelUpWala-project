import request from 'supertest';
import mongoose from 'mongoose';
import app from '../../src/app.js';
import { connectDB, disconnectDB } from '../../src/config/db.js';
import * as M from '../../src/models/index.js';
import { ensureInventory } from '../../src/modules/inventory/services/inventory.service.js';
import { smsOutbox } from '../../src/services/sms/index.js';
import { emailOutbox } from '../../src/services/emailService.js';
import { addDays, todayIST, toISODate } from '../../src/utils/dates.js';
import { PERMISSIONS, CANCELLATION_PRESETS } from '../../src/constants/index.js';
import { clearSettingsCache } from '../../src/services/settingsService.js';

export { M, request, app, smsOutbox, emailOutbox, mongoose };
export const PASSWORD = 'Passw0rd!x';
let counter = 0;
const uniq = () => { counter += 1; return `${Date.now().toString(36)}${counter}`; };
const mobileSeq = () => `9${String(Math.floor(100000000 + Math.random() * 899999999))}`;

export async function startApp() { await connectDB(); await Promise.all(Object.values(M).filter((m) => m?.modelName).map((m) => m.createCollection().catch(() => {}))); await Promise.all(Object.values(M).filter((m) => m?.modelName).map((m) => m.syncIndexes())); clearSettingsCache(); }
export async function stopApp() { await mongoose.connection.dropDatabase(); await disconnectDB(); }
export const api = () => request(app);
export const bearer = (t) => ({ Authorization: `Bearer ${t}` });

export async function makeUser(role = 'customer', over = {}) {
  const id = uniq();
  return M.User.create({ name: `${role} ${id}`, email: `${role}.${id}@test.local`, mobile: mobileSeq(), password: PASSWORD, role, emailVerified: true, mobileVerified: true, ...over });
}
export async function loginAs(user, audience = user.role) {
  const base = audience === 'customer' ? '/api/v1/auth' : `/api/v1/${audience}/auth`;
  const res = await api().post(`${base}/login`).send({ identifier: user.email, password: PASSWORD });
  if (res.status !== 200) throw new Error(`login failed ${res.status} ${JSON.stringify(res.body)}`);
  return { token: res.body.data.accessToken, cookies: res.headers['set-cookie'], user: res.body.data.user, res };
}
export async function makeCustomer(over) { const u = await makeUser('customer', over); return { user: u, ...(await loginAs(u)) }; }
export async function makeAdmin(over = {}) { const u = await makeUser('admin', { isSuperAdmin: true, permissions: [...PERMISSIONS], ...over }); return { user: u, ...(await loginAs(u)) }; }
export async function makeVendor({ approved = true, over = {} } = {}) {
  const u = await makeUser('vendor', over);
  const vendor = await M.Vendor.create({
    userId: u._id, businessName: `Biz ${uniq()}`, ownerName: u.name, businessEmail: u.email, businessMobile: u.mobile,
    approvalStatus: approved ? 'approved' : 'pending', kycStatus: approved ? 'verified' : 'not_submitted', approvedAt: approved ? new Date() : undefined,
  });
  return { user: u, vendor, ...(await loginAs(u)) };
}

let catCache = {};
export async function ensureCategory(name = 'Luxury') {
  catCache[name] ||= await M.Category.findOneAndUpdate({ slug: name.toLowerCase().replace(/\s+/g, '-') }, { $setOnInsert: { name, slug: name.toLowerCase().replace(/\s+/g, '-') } }, { upsert: true, returnDocument: 'after' });
  return catCache[name];
}
export const resetCaches = () => { catCache = {}; };

/** Direct-DB factory for an approved, publicly visible hotel with one room type and 60 days of inventory. */
export async function makeHotel(vendor, { city = 'Goa', approvalStatus = 'approved', totalRooms = 3, basePrice = 5000, extra = {}, roomOver = {}, days = 60 } = {}) {
  const cat = await ensureCategory('Luxury');
  const name = `Hotel ${uniq()}`;
  const hotel = await M.Hotel.create({
    vendorId: vendor._id, hotelName: name, slug: `${name.toLowerCase().replace(/\s+/g, '-')}`, description: 'A fine test hotel',
    category: cat._id, propertyType: 'Hotel', address: { line1: '1 Test Road' }, city, state: 'Goa', starRating: 4,
    images: [{ url: 'https://example.com/a.jpg', storage: 'external', isPrimary: true }], checkInTime: '14:00', checkOutTime: '11:00',
    cancellationPolicy: { type: 'free', rules: CANCELLATION_PRESETS.free }, approvalStatus, vendorActive: vendor.approvalStatus === 'approved', isActive: true,
    startingPrice: basePrice, averageRating: 8.5, totalReviews: 10, ...extra,
  });
  const room = await M.Room.create({
    hotelId: hotel._id, vendorId: vendor._id, roomName: 'Deluxe Room', maxAdults: 2, maxChildren: 1, maxGuests: 3, baseOccupancy: 2,
    totalRooms, basePrice, extraGuestPrice: 500, mealPlan: 'breakfast', ...roomOver,
  });
  await ensureInventory(room, { from: todayIST(), to: addDays(todayIST(), days) });
  return { hotel, room };
}
export const futureDate = (n) => toISODate(addDays(todayIST(), n));
export const lastOtp = (mobile) => [...smsOutbox].reverse().find((s) => s.mobile === mobile)?.otp;
export const lastEmailOtp = (to) => { const m = [...emailOutbox].reverse().find((e) => e.to === to && /verification code/i.test(e.subject)); return m?.html.match(/letter-spacing:6px;font-weight:bold">(\d{6})/)?.[1]; };
async function waitForValue(read, timeoutMs = 5000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const value = read();
    if (value) return value;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  return read();
}
export const waitForOtp = (mobile, timeoutMs) => waitForValue(() => lastOtp(mobile), timeoutMs);
export const waitForEmailOtp = (email, timeoutMs) => waitForValue(() => lastEmailOtp(email), timeoutMs);
