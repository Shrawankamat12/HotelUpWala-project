import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { startApp, stopApp, api, bearer, makeCustomer, makeVendor, makeAdmin, makeHotel, futureDate, waitForOtp, M } from '../helpers/index.js';
import { stay, book, payAndVerify } from '../helpers/booking.js';
import { mockGateway } from '../../src/modules/payments/providers/index.js';

beforeAll(startApp); afterAll(stopApp);
beforeEach(() => mockGateway.reset());
const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64, 1)]);

describe('Customer profile and addresses', () => {
  it('updates profile; changing email/mobile requires re-verification; uniqueness is enforced; unknown fields rejected', async () => {
    const c = await makeCustomer(); const other = await makeCustomer();
    const g = await api().get('/api/v1/customer/profile').set(bearer(c.token));
    expect(g.status).toBe(200); expect(g.body.data.password).toBeUndefined();
    const u = await api().patch('/api/v1/customer/profile').set(bearer(c.token)).send({ name: 'New Name', address: { city: 'Pune', state: 'MH' } });
    expect(u.body.data.user.name).toBe('New Name'); expect(u.body.data.verificationRequired).toEqual([]);
    const e = await api().patch('/api/v1/customer/profile').set(bearer(c.token)).send({ mobile: '9123456780' });
    expect(e.body.data.verificationRequired).toEqual(['mobile']); expect(e.body.data.user.mobileVerified).toBe(false);
    expect(await waitForOtp('9123456780')).toMatch(/^\d{6}$/);
    expect((await api().patch('/api/v1/customer/profile').set(bearer(c.token)).send({ email: other.user.email })).status).toBe(409);
    expect((await api().patch('/api/v1/customer/profile').set(bearer(c.token)).send({ role: 'admin' })).status).toBe(400);
    expect((await api().patch('/api/v1/customer/profile').set(bearer(c.token)).send({ mobile: '12345' })).status).toBe(400);
    expect((await M.User.findById(c.user._id)).role).toBe('customer');
  });
  it('address book: add, default switching, update, delete, per-user isolation', async () => {
    const c = await makeCustomer(); const o = await makeCustomer();
    const a1 = { line1: '12 MG Road', city: 'Pune', state: 'Maharashtra', postalCode: '411001' };
    const r1 = await api().post('/api/v1/customer/addresses').set(bearer(c.token)).send(a1);
    expect(r1.status).toBe(201); expect(r1.body.data.isDefault).toBe(true);                         // first address becomes default
    const r2 = await api().post('/api/v1/customer/addresses').set(bearer(c.token)).send({ ...a1, line1: 'Office Park', isDefault: true });
    const list = (await api().get('/api/v1/customer/addresses').set(bearer(c.token))).body.data;
    expect(list.filter((a) => a.isDefault).length).toBe(1); expect(list.find((a) => a.isDefault)._id).toBe(r2.body.data._id);
    expect((await api().patch(`/api/v1/customer/addresses/${r1.body.data._id}`).set(bearer(c.token)).send({ city: 'Mumbai' })).body.data.city).toBe('Mumbai');
    expect((await api().post('/api/v1/customer/addresses').set(bearer(c.token)).send({ ...a1, postalCode: '12' })).status).toBe(400);
    expect((await api().patch(`/api/v1/customer/addresses/${r1.body.data._id}`).set(bearer(o.token)).send({ city: 'Hack' })).status).toBe(404);
    expect((await api().delete(`/api/v1/customer/addresses/${r2.body.data._id}`).set(bearer(c.token))).status).toBe(200);
    expect((await api().get('/api/v1/customer/addresses').set(bearer(c.token))).body.data[0].isDefault).toBe(true); // default reassigned
  });
  it('profile image upload validates content', async () => {
    const c = await makeCustomer();
    const ok = await api().post('/api/v1/customer/profile/image').set(bearer(c.token)).attach('image', png, { filename: 'a.png', contentType: 'image/png' });
    expect(ok.status).toBe(200); expect(ok.body.data.profileImage.url).toMatch(/^\/uploads\/public\/profiles\//);
    expect(ok.body.data.user.profileImage.url).toBe(ok.body.data.profileImage.url);
    const profile = await api().get('/api/v1/customer/profile').set(bearer(c.token));
    expect(profile.body.data.profileImage.url).toBe(ok.body.data.profileImage.url);
    const bad = await api().post('/api/v1/customer/profile/image').set(bearer(c.token)).attach('image', Buffer.from('GIF89a-not-allowed-here'), { filename: 'a.gif', contentType: 'image/gif' });
    expect(bad.status).toBe(400);
    expect((await api().post('/api/v1/customer/profile/image').set(bearer(c.token))).status).toBe(400);
  });
});

describe('Role isolation for customers (cannot reach vendor/admin APIs)', () => {
  it('customer tokens get 403 on vendor and admin endpoints; vendor/admin tokens get 403 on customer endpoints', async () => {
    const c = await makeCustomer(); const v = await makeVendor(); const a = await makeAdmin();
    const get = (u, t) => api().get(u).set(bearer(t.token)).then((r) => r.status);
    for (const u of ['/api/v1/vendor/dashboard', '/api/v1/vendor/hotels', '/api/v1/vendor/bookings', '/api/v1/vendor/finance/summary', '/api/v1/admin/dashboard', '/api/v1/admin/vendors', '/api/v1/admin/bookings', '/api/v1/admin/payouts', '/api/v1/admin/settings', '/api/v1/admin/audit-logs']) expect(await get(u, c), u).toBe(403);
    for (const u of ['/api/v1/admin/dashboard', '/api/v1/admin/customers', '/api/v1/admin/settings']) expect(await get(u, v), u).toBe(403);
    for (const u of ['/api/v1/customer/profile', '/api/v1/customer/wishlist', '/api/v1/bookings', '/api/v1/customer/addresses']) { expect(await get(u, v), u).toBe(403); expect(await get(u, a), u).toBe(403); }
    for (const u of ['/api/v1/vendor/dashboard', '/api/v1/admin/dashboard', '/api/v1/customer/profile', '/api/v1/bookings']) expect(await api().get(u).then((r) => r.status), u).toBe(401);
  });
});

describe('Wishlist', () => {
  it('is per user, idempotent, only lists publicly visible hotels', async () => {
    const v = await makeVendor(); const c = await makeCustomer(); const o = await makeCustomer();
    const { hotel: h1 } = await makeHotel(v.vendor, { city: 'Wishville' }); const { hotel: h2 } = await makeHotel(v.vendor, { city: 'Wishville' }); const { hotel: hidden } = await makeHotel(v.vendor, { approvalStatus: 'pending' });
    expect((await api().post(`/api/v1/customer/wishlist/${h1._id}`).set(bearer(c.token))).status).toBe(201);
    expect((await api().post(`/api/v1/customer/wishlist/${h1._id}`).set(bearer(c.token))).status).toBe(201);   // idempotent
    await api().post(`/api/v1/customer/wishlist/${h2._id}`).set(bearer(c.token));
    expect((await api().post(`/api/v1/customer/wishlist/${hidden._id}`).set(bearer(c.token))).status).toBe(404);
    expect((await api().post('/api/v1/customer/wishlist/not-an-id').set(bearer(c.token))).status).toBe(400);
    expect(await M.Wishlist.countDocuments({ userId: c.user._id })).toBe(2);
    const l = await api().get('/api/v1/customer/wishlist').set(bearer(c.token)); expect(l.body.data.length).toBe(2); expect(l.body.meta.total).toBe(2);
    expect((await api().get('/api/v1/customer/wishlist').set(bearer(o.token))).body.data.length).toBe(0);     // not shared between users
    expect((await api().get('/api/v1/customer/wishlist/ids').set(bearer(c.token))).body.data.length).toBe(2);
    await api().delete(`/api/v1/customer/wishlist/${h1._id}`).set(bearer(c.token));
    expect((await api().get('/api/v1/customer/wishlist').set(bearer(c.token))).body.data.map((h) => h.id)).toEqual([String(h2._id)]);
    await M.Hotel.updateOne({ _id: h2._id }, { approvalStatus: 'suspended' });
    expect((await api().get('/api/v1/customer/wishlist').set(bearer(c.token))).body.data.length).toBe(0);     // suspended hotels vanish
    expect((await api().get('/api/v1/customer/wishlist')).status).toBe(401);
  });
});

describe('Reviews: eligibility, moderation, rating aggregation, vendor reply', () => {
  it('only completed stays can be reviewed, once; moderation gates visibility; rating recomputed on approval', async () => {
    const v = await makeVendor(); const c = await makeCustomer(); const other = await makeCustomer(); const a = await makeAdmin();
    const { hotel, room } = await makeHotel(v.vendor, { totalRooms: 3, extra: { checkInTime: '00:00', averageRating: 8, totalReviews: 10, ratingBase: { rating: 8, count: 10 } } });
    const b = await book(c, stay(hotel, room, { checkIn: futureDate(0), checkOut: futureDate(1) })); await payAndVerify(c, b); const id = b.body.data.booking.id;
    const review = (cust, body) => api().post('/api/v1/customer/reviews').set(bearer(cust.token)).send(body);
    const body = { bookingId: id, rating: 5, title: 'Lovely stay', comment: 'Spotless rooms and very helpful staff.' };
    expect((await review(c, body)).body.error.code).toBe('REVIEW_NOT_ELIGIBLE');                       // stay not completed yet
    await api().post(`/api/v1/vendor/bookings/${id}/check-in`).set(bearer(v.token)); await api().post(`/api/v1/vendor/bookings/${id}/check-out`).set(bearer(v.token));
    expect((await api().get('/api/v1/customer/reviews/eligible-bookings').set(bearer(c.token))).body.data.length).toBe(1);
    expect((await review(other, body)).status).toBe(404);                                              // someone else's booking
    expect((await review(c, { ...body, rating: 6 })).status).toBe(400);
    expect((await review(c, { ...body, comment: 'short' })).status).toBe(400);
    const r = await review(c, body); expect(r.status).toBe(201); expect(r.body.data.status).toBe('pending');
    expect((await review(c, body)).body.error.code).toBe('REVIEW_EXISTS');                             // one review per stay
    expect((await api().get(`/api/v1/hotels/${hotel._id}/reviews`)).body.data.length).toBe(0);         // pending reviews are not public
    expect((await api().get('/api/v1/customer/reviews/eligible-bookings').set(bearer(c.token))).body.data.length).toBe(0);
    expect((await api().get('/api/v1/vendor/reviews').set(bearer(v.token))).body.data.length).toBe(0);
    const pend = await api().get('/api/v1/admin/reviews?status=pending').set(bearer(a.token)); expect(pend.body.data.length).toBe(1);
    expect((await api().post(`/api/v1/admin/reviews/${r.body.data.id}/approve`).set(bearer(c.token)).send({})).status).toBe(403);
    expect((await api().post(`/api/v1/admin/reviews/${r.body.data.id}/approve`).set(bearer(a.token)).send({})).status).toBe(200);
    const pub = await api().get(`/api/v1/hotels/${hotel._id}/reviews`); expect(pub.body.data.length).toBe(1); expect(pub.body.data[0].author.name).toMatch(/^customer/);
    expect(JSON.stringify(pub.body)).not.toMatch(/@test\.local/);                                        // reviewer email is never exposed
    const h = await M.Hotel.findById(hotel._id); expect(h.totalReviews).toBe(11); expect(h.averageRating).toBeCloseTo((10 + 8 * 10) / 11, 1); // (5★ = 10/10) blended with the 10 historic reviews
    const rep = await api().post(`/api/v1/vendor/reviews/${r.body.data.id}/reply`).set(bearer(v.token)).send({ text: 'Thank you for staying with us!' });
    expect(rep.body.data.vendorReply.text).toMatch(/Thank you/);
    const v2 = await makeVendor(); expect((await api().post(`/api/v1/vendor/reviews/${r.body.data.id}/reply`).set(bearer(v2.token)).send({ text: 'hijack reply' })).status).toBe(404);
    await api().post(`/api/v1/admin/reviews/${r.body.data.id}/reject`).set(bearer(a.token)).send({ note: 'abusive' });
    expect((await M.Hotel.findById(hotel._id)).totalReviews).toBe(10);                                   // rejection removes it from the aggregate
    expect(await M.AuditLog.countDocuments({ entityId: r.body.data.id })).toBe(2);
  });
  it('no-show and cancelled stays cannot be reviewed; review window is enforced', async () => {
    const v = await makeVendor(); const c = await makeCustomer();
    const { hotel, room } = await makeHotel(v.vendor, { totalRooms: 3, extra: { checkInTime: '00:00' } });
    const b = await book(c, stay(hotel, room, { checkIn: futureDate(0), checkOut: futureDate(1) })); await payAndVerify(c, b); const id = b.body.data.booking.id;
    await api().post(`/api/v1/vendor/bookings/${id}/check-in`).set(bearer(v.token)); await api().post(`/api/v1/vendor/bookings/${id}/check-out`).set(bearer(v.token));
    await M.Booking.updateOne({ _id: id }, { $set: { checkOut: new Date(Date.now() - 200 * 86400000) } });
    expect((await api().post('/api/v1/customer/reviews').set(bearer(c.token)).send({ bookingId: id, rating: 4, comment: 'It was fine overall.' })).body.error.code).toBe('REVIEW_WINDOW_CLOSED');
    const b2 = await book(c, stay(hotel, room, { checkIn: futureDate(5), checkOut: futureDate(6) })); await payAndVerify(c, b2);
    await api().post(`/api/v1/bookings/${b2.body.data.booking.id}/cancel`).set(bearer(c.token)).send({ reason: 'cancel it' });
    expect((await api().post('/api/v1/customer/reviews').set(bearer(c.token)).send({ bookingId: b2.body.data.booking.id, rating: 1, comment: 'Never stayed here.' })).body.error.code).toBe('REVIEW_NOT_ELIGIBLE');
  });
});

describe('My bookings tabs, notifications, support tickets', () => {
  it('lists upcoming / cancelled bookings with pagination and hides other customers\' bookings', async () => {
    const v = await makeVendor(); const c = await makeCustomer(); const o = await makeCustomer(); const { hotel, room } = await makeHotel(v.vendor, { totalRooms: 5 });
    const b1 = await book(c, stay(hotel, room, { checkIn: futureDate(10), checkOut: futureDate(11) })); await payAndVerify(c, b1);
    const b2 = await book(c, stay(hotel, room, { checkIn: futureDate(20), checkOut: futureDate(21) })); await payAndVerify(c, b2);
    await api().post(`/api/v1/bookings/${b2.body.data.booking.id}/cancel`).set(bearer(c.token)).send({ reason: 'changed mind' });
    await book(c, stay(hotel, room, { checkIn: futureDate(30), checkOut: futureDate(31) }));               // unpaid
    const list = (s) => api().get(`/api/v1/bookings?status=${s}`).set(bearer(c.token));
    expect((await list('upcoming')).body.data.length).toBe(1); expect((await list('cancelled')).body.data.length).toBe(1); expect((await list('pending_payment')).body.data.length).toBe(1);
    expect((await list('all')).body.data.length).toBe(3);
    expect((await api().get('/api/v1/bookings?limit=1&page=2').set(bearer(c.token))).body.meta).toMatchObject({ page: 2, limit: 1, total: 3, totalPages: 3 });
    expect((await api().get(`/api/v1/bookings/${b1.body.data.booking.id}`).set(bearer(o.token))).status).toBe(404);
    expect((await api().get('/api/v1/bookings').set(bearer(o.token))).body.data.length).toBe(0);
    const detail = (await api().get(`/api/v1/bookings/${b1.body.data.booking.id}`).set(bearer(c.token))).body.data;
    expect(JSON.stringify(detail)).not.toMatch(/commission|vendorNet|vendorId|gstin/i);                  // internal money split is never shown to guests
  });
  it('notifications are generated for bookings and are private to each user', async () => {
    const v = await makeVendor(); const c = await makeCustomer(); const o = await makeCustomer(); const { hotel, room } = await makeHotel(v.vendor);
    const b = await book(c, stay(hotel, room)); await payAndVerify(c, b);
    const n = (await api().get('/api/v1/notifications').set(bearer(c.token))).body;
    expect(n.data.some((x) => x.type === 'booking_confirmed')).toBe(true); expect(n.meta.unread).toBeGreaterThan(0);
    expect((await api().get('/api/v1/notifications').set(bearer(v.token))).body.data.some((x) => x.type === 'new_booking')).toBe(true);
    expect((await api().get('/api/v1/notifications').set(bearer(o.token))).body.data.length).toBe(0);
    const id = n.data[0]._id;
    expect((await api().post(`/api/v1/notifications/${id}/read`).set(bearer(o.token))).status).toBe(404);   // cannot touch another user's
    expect((await api().post(`/api/v1/notifications/${id}/read`).set(bearer(c.token))).status).toBe(200);
    const before = (await api().get('/api/v1/notifications/unread-count').set(bearer(c.token))).body.data.unread;
    await api().post('/api/v1/notifications/read-all').set(bearer(c.token));
    expect((await api().get('/api/v1/notifications/unread-count').set(bearer(c.token))).body.data.unread).toBe(0); expect(before).toBeGreaterThanOrEqual(0);
    expect((await api().get('/api/v1/notifications')).status).toBe(401);
  });
  it('support tickets: create, reply, admin answers (user notified), cannot attach or read others\' items', async () => {
    const v = await makeVendor(); const c = await makeCustomer(); const o = await makeCustomer(); const a = await makeAdmin(); const { hotel, room } = await makeHotel(v.vendor);
    const b = await book(c, stay(hotel, room)); await payAndVerify(c, b);
    const t = await api().post('/api/v1/support/tickets').set(bearer(c.token)).send({ subject: 'Need an invoice correction', message: 'GST number is missing on my invoice please fix.', category: 'booking', bookingId: b.body.data.booking.id });
    expect(t.status).toBe(201); expect(t.body.data.ticketNumber).toMatch(/^TKT-/);
    expect((await api().post('/api/v1/support/tickets').set(bearer(o.token)).send({ subject: 'Attach foreign booking', message: 'This is not my booking at all!', bookingId: b.body.data.booking.id })).status).toBe(404);
    expect((await api().get(`/api/v1/support/tickets/${t.body.data._id}`).set(bearer(o.token))).status).toBe(404);
    expect((await api().get('/api/v1/support/tickets').set(bearer(o.token))).body.data.length).toBe(0);
    expect((await api().get('/api/v1/support/tickets').set(bearer(a.token))).status).toBe(403);       // admins use the admin endpoints
    const adm = await api().get('/api/v1/admin/support/tickets?status=open').set(bearer(a.token)); expect(adm.body.data.length).toBe(1);
    const rep = await api().post(`/api/v1/admin/support/tickets/${t.body.data._id}/messages`).set(bearer(a.token)).send({ message: 'We have updated the invoice for you.' });
    expect(rep.body.data.status).toBe('in_progress'); expect(rep.body.data.messages.length).toBe(2);
    expect((await api().get('/api/v1/notifications').set(bearer(c.token))).body.data.some((x) => x.type === 'support_reply')).toBe(true);
    expect((await api().post(`/api/v1/support/tickets/${t.body.data._id}/messages`).set(bearer(c.token)).send({ message: 'Thanks, that works.' })).body.data.messages.length).toBe(3);
    await api().patch(`/api/v1/admin/support/tickets/${t.body.data._id}`).set(bearer(a.token)).send({ status: 'resolved' });
    expect((await api().post(`/api/v1/support/tickets/${t.body.data._id}/close`).set(bearer(c.token))).body.data.status).toBe('closed');
    expect((await api().post(`/api/v1/support/tickets/${t.body.data._id}/messages`).set(bearer(c.token)).send({ message: 'One more thing...' })).status).toBe(409);
    const vt = await api().post('/api/v1/support/tickets').set(bearer(v.token)).send({ subject: 'Payout question', message: 'When will my payout arrive please?', category: 'payout' });
    expect(vt.status).toBe(201); expect(vt.body.data.userRole).toBe('vendor');
  });
  it('contact form stores messages; public content endpoints work without login', async () => {
    const r = await api().post('/api/v1/contact').send({ name: 'Visitor', email: 'v@example.com', subject: 'Question', message: 'How do I list my hotel on your platform?' });
    expect(r.status).toBe(201); expect(await M.ContactMessage.countDocuments({ email: 'v@example.com' })).toBe(1);
    expect((await api().post('/api/v1/contact').send({ name: 'x', email: 'bad', subject: 'a', message: 'short' })).status).toBe(400);
    expect((await api().post('/api/v1/public/newsletter').send({ email: 'sub@example.com' })).status).toBe(200);
    for (const u of ['/api/v1/public/home', '/api/v1/public/cities', '/api/v1/public/categories', '/api/v1/public/amenities', '/api/v1/public/offers', '/api/v1/public/faqs', '/api/v1/public/banners']) expect((await api().get(u)).status, u).toBe(200);
    expect((await api().get('/api/v1/public/cms/nonexistent-page')).status).toBe(404);
  });
});
