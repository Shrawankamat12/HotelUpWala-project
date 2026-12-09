import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { startApp, stopApp, api, bearer, makeCustomer, makeVendor, makeAdmin, makeHotel, ensureCategory, futureDate, loginAs, makeUser, M, PASSWORD } from '../helpers/index.js';
import { stay, book, payAndVerify } from '../helpers/booking.js';
import { mockGateway } from '../../src/modules/payments/providers/index.js';
import { PERMISSIONS } from '../../src/constants/index.js';
import { clearSettingsCache } from '../../src/services/settingsService.js';

beforeAll(startApp); afterAll(stopApp);
beforeEach(() => mockGateway.reset());

describe('Admin permission model', () => {
  it('every admin endpoint enforces its own permission; super admin passes; no-permission admin gets nothing', async () => {
    const none = await makeAdmin({ isSuperAdmin: false, permissions: [] }); const sup = await makeAdmin();
    const routes = [['get', '/dashboard'], ['get', '/vendors'], ['get', '/hotels'], ['get', '/customers'], ['get', '/bookings'], ['get', '/payments'], ['get', '/refunds'], ['get', '/payouts'], ['get', '/reports/bookings'], ['get', '/settings'], ['get', '/audit-logs'],
      ['get', '/categories'], ['get', '/coupons'], ['get', '/cms-pages'], ['get', '/faqs'], ['get', '/banners'], ['get', '/amenities'], ['get', '/cities'], ['get', '/contact-messages'], ['get', '/support/tickets'], ['get', '/reviews'], ['get', '/admins'], ['get', '/permissions']];
    for (const [m, p] of routes) {
      expect((await api()[m](`/api/v1/admin${p}`).set(bearer(none.token))).status, p).toBe(403);
      expect((await api()[m](`/api/v1/admin${p}`).set(bearer(sup.token))).status, p).toBe(200);
    }
    const one = await makeAdmin({ isSuperAdmin: false, permissions: ['dashboard.view'] });
    expect((await api().get('/api/v1/admin/dashboard').set(bearer(one.token))).status).toBe(200);
    expect((await api().get('/api/v1/admin/bookings').set(bearer(one.token))).status).toBe(403);
  });
  it('super admin manages admins safely: no privilege escalation, no self-edit, immediate revocation, strong passwords', async () => {
    const sup = await makeAdmin(); const mgr = await makeAdmin({ isSuperAdmin: false, permissions: ['admins.manage', 'dashboard.view'] });
    const create = (who, body) => api().post('/api/v1/admin/admins').set(bearer(who.token)).send(body);
    const base = { name: 'Support Lead', email: 'lead@company.com', password: 'Str0ngPassw0rd!', permissions: ['support.manage'] };
    expect((await create(sup, { ...base, password: 'short1' })).status).toBe(400);
    expect((await create(mgr, base)).status).toBe(403);                                              // mgr does not hold support.manage
    expect((await create(mgr, { ...base, permissions: ['dashboard.view'], isSuperAdmin: true })).status).toBe(403);
    expect((await create(mgr, { ...base, permissions: ['dashboard.view'] })).status).toBe(201);
    const made = await create(sup, { ...base, email: 'lead2@company.com' }); expect(made.status).toBe(201); expect(made.body.data.password).toBeUndefined();
    const leadLogin = await api().post('/api/v1/admin/auth/login').send({ identifier: 'lead2@company.com', password: 'Str0ngPassw0rd!' }); expect(leadLogin.status).toBe(200);
    const lead = { token: leadLogin.body.data.accessToken };
    expect((await api().get('/api/v1/admin/contact-messages').set(bearer(lead.token))).status).toBe(200);
    expect((await api().patch(`/api/v1/admin/admins/${made.body.data._id}`).set(bearer(sup.token)).send({ permissions: ['dashboard.view'] })).status).toBe(200);
    expect((await api().get('/api/v1/admin/contact-messages').set(bearer(lead.token))).status).toBe(401);   // old token revoked at once
    expect((await api().patch(`/api/v1/admin/admins/${sup.user._id}`).set(bearer(sup.token)).send({ status: 'blocked' })).status).toBe(403); // cannot lock yourself out
    expect((await api().patch(`/api/v1/admin/admins/${sup.user._id}`).set(bearer(mgr.token)).send({ permissions: [] })).status).toBe(403);    // cannot touch a super admin
    expect((await api().post('/api/v1/admin/admins').set(bearer(sup.token)).send({ ...base, email: 'x@y.com', permissions: ['not.a.perm'] })).status).toBe(400);
    expect((await api().get('/api/v1/admin/permissions').set(bearer(sup.token))).body.data).toEqual(PERMISSIONS);
    expect(await M.AuditLog.countDocuments({ action: { $in: ['admin.create', 'admin.update'] } })).toBe(3);
  });
});

describe('Admin account email verification', () => {
  it('limits status lookup and verification to admins.manage and preserves vendor moderation', async () => {
    const admin = await makeAdmin();
    const limited = await makeAdmin({ isSuperAdmin: false, permissions: [] });
    const customer = await makeUser('customer', {
      email: 'manual.customer@example.com',
      emailVerified: false,
      mobileVerified: false,
    });
    const vendorCaller = await makeVendor();
    const vendorUser = await makeUser('vendor', {
      email: 'manual.vendor@example.com',
      emailVerified: false,
      mobileVerified: true,
    });
    const vendor = await M.Vendor.create({
      userId: vendorUser._id,
      businessName: 'Manual Verification Hotel',
      ownerName: vendorUser.name,
      businessEmail: vendorUser.email,
      businessMobile: vendorUser.mobile,
      approvalStatus: 'pending',
      kycStatus: 'not_submitted',
    });
    const statusPath = (email) => `/api/v1/admin/users/verification-status?email=${encodeURIComponent(email)}`;
    const verify = (who, body) => api().post('/api/v1/admin/users/verify-email').set(bearer(who.token)).send(body);
    const body = { email: customer.email, reason: 'Identity reviewed by support' };

    expect((await api().get(statusPath(customer.email))).status).toBe(401);
    expect((await api().get(statusPath(customer.email)).set(bearer(limited.token))).status).toBe(403);
    expect((await api().get(statusPath(customer.email)).set(bearer(vendorCaller.token))).status).toBe(403);
    expect((await api().post('/api/v1/admin/users/verify-email').send(body)).status).toBe(401);
    expect((await verify(limited, body)).status).toBe(403);
    expect((await verify(admin, body)).status).toBe(200);
    expect((await verify(admin, { email: customer.email })).status).toBe(400);
    expect((await M.User.findById(customer._id)).mobileVerified).toBe(false);

    const vendorStatus = await api().get(statusPath(vendorUser.email)).set(bearer(admin.token));
    expect(vendorStatus.status).toBe(200);
    expect(vendorStatus.body.data).toMatchObject({
      accountType: 'vendor',
      emailVerified: false,
      mobileVerified: true,
      vendor: { approvalStatus: 'pending', kycStatus: 'not_submitted' },
    });
    const vendorVerified = await verify(admin, {
      email: vendorUser.email,
      reason: 'Vendor identity reviewed by support',
    });
    expect(vendorVerified.status).toBe(200);
    expect(vendorVerified.body.data).toMatchObject({
      accountType: 'vendor',
      emailVerified: true,
      mobileVerified: true,
    });
    const savedVendor = await M.Vendor.findById(vendor._id);
    expect(savedVendor.approvalStatus).toBe('pending');
    expect(savedVendor.kycStatus).toBe('not_submitted');
    expect((await verify(admin, {
      email: 'missing.account@example.com',
      reason: 'Identity reviewed by support',
    })).status).toBe(404);
    expect(await M.User.countDocuments({ email: 'missing.account@example.com' })).toBe(0);
    expect(await M.AuditLog.countDocuments({ action: 'user.email.verify.manual' })).toBe(2);
  });
});

describe('Admin dashboard, customers, bookings', () => {
  it('dashboard totals reflect real data; customer search/block/unblock revokes access immediately', async () => {
    const a = await makeAdmin(); const v = await makeVendor(); const c = await makeCustomer(); const base = (await api().get('/api/v1/admin/dashboard').set(bearer(a.token))).body.data;
    const { hotel, room } = await makeHotel(v.vendor, { basePrice: 10000, totalRooms: 3 });
    await makeHotel(v.vendor, { approvalStatus: 'pending' });
    const b = await book(c, stay(hotel, room)); await payAndVerify(c, b);
    const d = (await api().get('/api/v1/admin/dashboard').set(bearer(a.token))).body.data;
    expect(d.totalCustomers - base.totalCustomers).toBe(0 + 0);                                          // c created before baseline
    expect(d.totalBookings - base.totalBookings).toBe(1); expect(d.totalHotels - base.totalHotels).toBe(2); expect(d.pendingHotelApprovals - base.pendingHotelApprovals).toBe(1);
    expect(d.activeProperties - base.activeProperties).toBe(1); expect(d.totalRevenue - base.totalRevenue).toBeCloseTo(b.body.data.booking.price.totalAmount, 2);
    expect(d.platformCommission - base.platformCommission).toBeCloseTo(3000, 2);                          // 15% of 20,000
    // customers
    const s = await api().get(`/api/v1/admin/customers?q=${encodeURIComponent(c.user.email.slice(0, 12))}`).set(bearer(a.token)); expect(s.body.data.some((x) => x._id === String(c.user._id))).toBe(true);
    expect(JSON.stringify(s.body)).not.toMatch(/\$2[aby]\$/);
    const det = await api().get(`/api/v1/admin/customers/${c.user._id}`).set(bearer(a.token)); expect(det.body.data.stats.bookings).toBe(1);
    expect((await api().get(`/api/v1/admin/customers/${v.user._id}`).set(bearer(a.token))).status).toBe(404);   // vendors are not customers
    expect((await api().post(`/api/v1/admin/customers/${c.user._id}/block`).set(bearer(a.token)).send({ reason: 'x' })).status).toBe(400);
    expect((await api().post(`/api/v1/admin/customers/${c.user._id}/block`).set(bearer(a.token)).send({ reason: 'Fraudulent chargebacks' })).status).toBe(200);
    expect((await api().get('/api/v1/auth/me').set(bearer(c.token))).status).toBe(401);                      // token dead instantly
    expect((await api().post('/api/v1/auth/login').send({ identifier: c.user.email, password: PASSWORD })).status).toBe(403);
    expect((await api().post(`/api/v1/admin/customers/${c.user._id}/unblock`).set(bearer(a.token))).status).toBe(200);
    expect((await api().post('/api/v1/auth/login').send({ identifier: c.user.email, password: PASSWORD })).status).toBe(200);
    expect(await M.AuditLog.countDocuments({ entityId: c.user._id, action: { $in: ['customer.block', 'customer.unblock'] } })).toBe(2);
  });
  it('admin sees every booking, can search/filter, view full detail and force-cancel with a refund override', async () => {
    const a = await makeAdmin(); const v = await makeVendor(); const c = await makeCustomer(); const { hotel, room } = await makeHotel(v.vendor, { totalRooms: 3 });
    const b = await book(c, stay(hotel, room)); await payAndVerify(c, b); const id = b.body.data.booking.id; const num = (await M.Booking.findById(id)).bookingNumber;
    expect((await api().get(`/api/v1/admin/bookings?q=${num}`).set(bearer(a.token))).body.data.length).toBe(1);
    expect((await api().get(`/api/v1/admin/bookings?status=confirmed&vendorId=${v.vendor._id}`).set(bearer(a.token))).body.data.length).toBe(1);
    expect((await api().get(`/api/v1/admin/bookings?status=cancelled&vendorId=${v.vendor._id}`).set(bearer(a.token))).body.data.length).toBe(0);
    expect((await api().get(`/api/v1/admin/bookings?status=bogus`).set(bearer(a.token))).status).toBe(400);
    const det = (await api().get(`/api/v1/admin/bookings/${id}`).set(bearer(a.token))).body.data;
    expect(det.payments.length).toBe(1); expect(det.commission.amount).toBe((await M.Booking.findById(id)).commissionSnapshot.amount); expect(det.booking.statusHistory.length).toBe(2); expect(det.customer.email).toBe(c.user.email);
    expect(JSON.stringify(det)).not.toMatch(/"raw"/);                                                       // raw gateway payload is not exposed
    const x = await api().post(`/api/v1/admin/bookings/${id}/cancel`).set(bearer(a.token)).send({ reason: 'Fraud review', fullRefund: true });
    expect(x.status).toBe(200); expect(x.body.data.bookingStatus).toBe('refunded');
    expect((await M.Refund.findOne({ bookingId: id })).amount).toBeCloseTo(b.body.data.booking.price.totalAmount, 2);
    expect((await api().post(`/api/v1/admin/bookings/${id}/cancel`).set(bearer(a.token)).send({ reason: 'Fraud review' })).status).toBe(409);
  });
});

describe('Content management (categories, amenities, coupons, FAQs, CMS pages, banners)', () => {
  it('category/amenity CRUD with auto-slugs, duplicate protection, in-use protection and audit trail', async () => {
    const a = await makeAdmin(); const v = await makeVendor(); const h = (path, m, body, id = '') => api()[m](`/api/v1/admin/${path}${id}`).set(bearer(a.token)).send(body);
    const c = await h('categories', 'post', { name: 'Heritage Stays', icon: 'fa-landmark' }); expect(c.status).toBe(201); expect(c.body.data.slug).toBe('heritage-stays');
    expect((await h('categories', 'post', { name: 'Heritage Stays' })).status).toBe(409);
    expect((await h('categories', 'post', { name: 'X' })).status).toBe(400);
    expect((await h(`categories/${c.body.data._id}`, 'patch', { description: 'Palaces & havelis', active: false }, '')).body.data.active).toBe(false);
    const am = await h('amenities', 'post', { name: 'Rooftop Bar', filterable: true }); expect(am.body.data.slug).toBe('rooftop-bar');
    const { hotel } = await makeHotel(v.vendor, { extra: { amenities: [am.body.data._id] } });
    expect((await h(`amenities/${am.body.data._id}`, 'delete', undefined)).body.error.code).toBe('IN_USE');
    expect((await h(`categories/${(await ensureCategory('Luxury'))._id}`, 'delete', undefined)).body.error.code).toBe('IN_USE');
    expect((await h(`categories/${c.body.data._id}`, 'delete', undefined)).status).toBe(200);
    expect((await api().get('/api/v1/public/amenities')).body.data.some((x) => x.slug === 'rooftop-bar')).toBe(true);
    expect(await M.AuditLog.countDocuments({ action: { $regex: '^(category|amenity)\\.' } })).toBe(4);   // create, update, amenity create, category delete (blocked in-use deletes are not logged)
    expect(hotel).toBeTruthy();
  });
  it('coupon management validates rules; code is immutable; usage works end-to-end', async () => {
    const a = await makeAdmin(); const lim = await makeAdmin({ isSuperAdmin: false, permissions: ['content.manage'] });
    const post = (b, who = a) => api().post('/api/v1/admin/coupons').set(bearer(who.token)).send(b);
    expect((await post({ code: 'save20', discountType: 'percentage', value: 20, maxDiscount: 500 }, lim)).status).toBe(403);   // content.manage != coupons.manage
    expect((await post({ code: 'bad code!', discountType: 'flat', value: 100 })).status).toBe(400);
    expect((await post({ code: 'TOOMUCH', discountType: 'percentage', value: 150 })).status).toBe(400);
    expect((await post({ code: 'BACKWARDS', discountType: 'flat', value: 10, validFrom: '2030-01-10', validTill: '2030-01-01' })).status).toBe(400);
    const ok = await post({ code: 'save20', title: '20% off', discountType: 'percentage', value: 20, maxDiscount: 500, minBookingAmount: 1000, usageLimit: 100, perUserLimit: 2 });
    expect(ok.status).toBe(201); expect(ok.body.data.code).toBe('SAVE20');
    expect((await post({ code: 'SAVE20', discountType: 'flat', value: 5 })).status).toBe(409);
    const upd = await api().patch(`/api/v1/admin/coupons/${ok.body.data._id}`).set(bearer(a.token)).send({ value: 25 }); expect(upd.body.data.value).toBe(25);
    expect((await api().patch(`/api/v1/admin/coupons/${ok.body.data._id}`).set(bearer(a.token)).send({ code: 'NEWCODE' })).status).toBe(400);
    expect((await api().get('/api/v1/public/offers')).body.data.some((o) => o.code === 'SAVE20')).toBe(true);
    await api().patch(`/api/v1/admin/coupons/${ok.body.data._id}`).set(bearer(a.token)).send({ active: false });
    expect((await api().get('/api/v1/public/offers')).body.data.some((o) => o.code === 'SAVE20')).toBe(false);
  });
  it('CMS pages are sanitised (no scripts / event handlers / javascript: links); FAQs and banners validate input', async () => {
    const a = await makeAdmin();
    const evil = '<h1 onclick="steal()">Terms</h1><script>alert(1)</script><p>Hello <a href="javascript:alert(2)">bad</a> <a href="https://ok.example/x" onclick="x()">good</a></p><img src=x onerror=alert(3)><iframe src="//evil"></iframe>';
    const p = await api().post('/api/v1/admin/cms-pages').set(bearer(a.token)).send({ title: 'Terms Test', content: evil, published: true });
    expect(p.status).toBe(201); expect(p.body.data.slug).toBe('terms-test');
    const c = p.body.data.content;
    expect(c).not.toMatch(/script|onclick|onerror|javascript:|<img|iframe|alert/i); expect(c).toContain('<h1>Terms</h1>'); expect(c).toContain('href="https://ok.example/x"');
    expect((await api().get('/api/v1/public/cms/terms-test')).body.data.content).toBe(c);
    await api().patch(`/api/v1/admin/cms-pages/${p.body.data._id}`).set(bearer(a.token)).send({ published: false });
    expect((await api().get('/api/v1/public/cms/terms-test')).status).toBe(404);                           // unpublished pages are not public
    expect((await api().post('/api/v1/admin/faqs').set(bearer(a.token)).send({ question: 'How do I pay?', answer: 'Online via the gateway.' })).status).toBe(201);
    expect((await api().get('/api/v1/public/faqs')).body.data.some((f) => f.question === 'How do I pay?')).toBe(true);
    expect((await api().post('/api/v1/admin/banners').set(bearer(a.token)).send({ title: 'Monsoon', linkUrl: 'javascript:alert(1)' })).status).toBe(400);
    expect((await api().post('/api/v1/admin/banners').set(bearer(a.token)).send({ title: 'Monsoon', linkUrl: '/offers', placement: 'hero' })).status).toBe(201);
    expect((await api().get('/api/v1/public/banners?placement=hero')).body.data.length).toBe(1);
    expect((await api().post('/api/v1/admin/cities').set(bearer(a.token)).send({ name: 'Udaipur', state: 'Rajasthan', popular: true })).body.data.key).toBe('udaipur');
  });
  it('public homepage reflects admin-published layout, destinations, property types, offers and About content', async () => {
    const admin = await makeAdmin();
    const headers = bearer(admin.token);
    const homePage = await api().post('/api/v1/admin/cms-pages').set(headers).send({
      slug: 'home',
      title: 'Home',
      published: true,
      heroTitle: 'Stay Smart. Stay Comfortable.\nOnly at HotelUpWala',
      heroSubtitle: 'Managed subtitle from admin.',
      heroIntervalMs: 6000,
      sections: [{ key: 'hero', title: 'Hero slider', order: 0, visible: true }, { key: 'offers', title: 'Offers', order: 10, visible: false }],
    });
    expect(homePage.status).toBe(201);
    const aboutPage = await api().post('/api/v1/admin/cms-pages').set(headers).send({
      slug: 'about',
      title: 'About HotelUpWala',
      content: 'A clear way to find stays.',
      published: true,
      sections: [{ key: 'story', title: 'Our Story', body: 'Built around real hotel inventory.', visible: true }],
    });
    expect(aboutPage.status).toBe(201);
    const city = await api().post('/api/v1/admin/cities').set(headers).send({ name: 'Dynamic City', description: 'A published destination.', popular: true, order: 2 });
    expect(city.status).toBe(201);
    const category = await api().post('/api/v1/admin/categories').set(headers).send({
      name: 'Managed Hotel Type',
      match: { field: 'propertyType', value: 'Hotel' },
      active: true,
      order: 1,
    });
    expect(category.status).toBe(201);
    const banner = await api().post('/api/v1/admin/banners').set(headers).send({
      title: 'Managed hero slide',
      subtitle: 'A current admin message.',
      placement: 'hero',
      buttonText: 'Find a stay',
      linkUrl: '/hotels',
      active: true,
      order: 0,
    });
    expect(banner.status).toBe(201);
    const offer = await api().post('/api/v1/admin/coupons').set(headers).send({
      code: 'HOME2026',
      title: 'A published booking offer',
      description: 'Valid offer details.',
      discountType: 'flat',
      value: 250,
      isPublic: true,
      active: true,
    });
    expect(offer.status).toBe(201);

    const response = await api().get('/api/v1/public/home');
    expect(response.status).toBe(200);
    expect(response.body.data.heroTitle).toBe('Stay Smart. Stay Comfortable.\nOnly at HotelUpWala');
    expect(response.body.data.heroSubtitle).toBe('Managed subtitle from admin.');
    expect(response.body.data.heroIntervalMs).toBe(6000);
    expect(response.body.data.testimonials).toBeUndefined();
    expect(Array.isArray(response.body.data.propertyTypes)).toBe(true);
    expect(Array.isArray(response.body.data.locations)).toBe(true);
    expect(response.body.data.sections.find((section) => section.key === 'offers').visible).toBe(false);
    expect(response.body.data.destinations.some((destination) => destination.key === 'dynamic city')).toBe(true);
    expect(response.body.data.categories.some((item) => item.match?.value === 'Hotel')).toBe(true);
    expect(response.body.data.banners.some((item) => item.title === 'Managed hero slide' && item.buttonText === 'Find a stay')).toBe(true);
    expect(response.body.data.offers.some((item) => item.code === 'HOME2026')).toBe(true);
    expect(response.body.data.about.sections.some((section) => section.key === 'story')).toBe(true);
  });
});

describe('Settings, broadcast notifications, audit logs, reports', () => {
  it('platform settings are validated, audited and change pricing for new quotes immediately', async () => {
    const a = await makeAdmin(); const v = await makeVendor(); const c = await makeCustomer(); const { hotel, room } = await makeHotel(v.vendor, { basePrice: 5000 });
    const quote = () => api().post('/api/v1/bookings/quote').set(bearer(c.token)).send(stay(hotel, room)).then((r) => r.body.data);
    const before = await quote(); expect(before.platformFee).toBe(99);
    const patch = (b) => api().patch('/api/v1/admin/settings').set(bearer(a.token)).send(b);
    expect((await patch({})).status).toBe(400); expect((await patch({ platformFee: -1 })).status).toBe(400); expect((await patch({ bogus: 1 })).status).toBe(400);
    expect((await patch({ taxSlabs: [{ upTo: 5000, ratePercent: 5 }, { upTo: 3000, ratePercent: 12 }, { ratePercent: 18 }] })).status).toBe(400);   // not increasing
    expect((await patch({ taxSlabs: [{ upTo: 1000, ratePercent: 0 }, { upTo: 7500, ratePercent: 5 }] })).status).toBe(400);                           // last slab must be open-ended
    const ok = await patch({ platformFee: 149, taxSlabs: [{ ratePercent: 12 }], holdMinutes: 20 });
    expect(ok.status).toBe(200);
    const after = await quote(); expect(after.platformFee).toBe(149); expect(after.taxes).toBe(1200);        // 12% of 10,000
    expect(after.holdMinutes).toBe(20); expect(after.totalAmount).toBe(10000 + 1200 + 149);
    const bk = await book(c, stay(hotel, room)); expect(bk.body.data.booking.price.totalAmount).toBe(11349);
    expect(new Date(bk.body.data.booking.holdExpiresAt) - Date.now()).toBeGreaterThan(19 * 60000);
    await patch({ platformFee: 99, taxSlabs: [{ upTo: 7500, ratePercent: 5 }, { ratePercent: 18 }], holdMinutes: 15 }); clearSettingsCache();
    const log = await api().get('/api/v1/admin/audit-logs?action=settings').set(bearer(a.token)); expect(log.body.data.length).toBeGreaterThanOrEqual(2);
    expect(log.body.data[0].actorId.email).toBe(a.user.email);
    expect((await M.Booking.findById(bk.body.data.booking.id)).taxSnapshot.configVersion).toBeGreaterThan(1);   // booking remembers which config priced it
  });
  it('broadcast reaches the chosen audience only; audit log is filterable', async () => {
    const a = await makeAdmin(); const c1 = await makeCustomer(); const v1 = await makeVendor();
    expect((await api().post('/api/v1/admin/notifications/broadcast').set(bearer(a.token)).send({ audience: 'users', title: 'Hello', message: 'Targeted', userIds: [] })).status).toBe(400);
    const r = await api().post('/api/v1/admin/notifications/broadcast').set(bearer(a.token)).send({ audience: 'vendor', title: 'Policy update', message: 'New payout schedule from Monday.' });
    expect(r.status).toBe(201); expect(r.body.data.recipients).toBeGreaterThanOrEqual(1);
    expect((await api().get('/api/v1/notifications').set(bearer(v1.token))).body.data.some((n) => n.type === 'announcement')).toBe(true);
    expect((await api().get('/api/v1/notifications').set(bearer(c1.token))).body.data.some((n) => n.type === 'announcement')).toBe(false);
    expect((await api().get('/api/v1/admin/notifications/announcements').set(bearer(a.token))).body.data.length).toBeGreaterThanOrEqual(1);
    const logs = await api().get(`/api/v1/admin/audit-logs?action=notification&actorId=${a.user._id}`).set(bearer(a.token)); expect(logs.body.data.length).toBeGreaterThanOrEqual(1);
    expect((await api().get('/api/v1/admin/audit-logs?limit=1000').set(bearer(a.token))).status).toBe(400);
  });
  it('reports: JSON + CSV exports, formula-injection safe, and every export is audited', async () => {
    const a = await makeAdmin(); const v = await makeVendor(); const c = await makeCustomer();
    const { hotel, room } = await makeHotel(v.vendor, { extra: { hotelName: '=HYPERLINK("http://evil","x")' }, totalRooms: 3 });
    const b = await book(c, stay(hotel, room)); await payAndVerify(c, b);
    const j = await api().get('/api/v1/admin/reports/bookings').set(bearer(a.token)); expect(j.body.data.count).toBeGreaterThanOrEqual(1);
    const csv = await api().get('/api/v1/admin/reports/bookings?format=csv').set(bearer(a.token));
    expect(csv.headers['content-type']).toMatch(/text\/csv/); expect(csv.headers['content-disposition']).toMatch(/attachment/);
    expect(csv.text).toContain("'=HYPERLINK"); expect(csv.text).not.toMatch(/(^|,)=HYPERLINK/m);
    for (const t of ['revenue', 'commission', 'refunds', 'payouts']) expect((await api().get(`/api/v1/admin/reports/${t}`).set(bearer(a.token))).status, t).toBe(200);
    expect((await api().get('/api/v1/admin/reports/secrets').set(bearer(a.token))).status).toBe(400);
    const rev = (await api().get('/api/v1/admin/reports/revenue').set(bearer(a.token))).body.data.rows; expect(rev.reduce((s, r) => s + r.bookings, 0)).toBeGreaterThanOrEqual(1);
    expect(await M.AuditLog.countDocuments({ action: 'report.export' })).toBeGreaterThanOrEqual(6);
  });
});

describe('Inbox and newsletter management', () => {
  it('admin handles contact messages and newsletter subscribers separately', async () => {
    const a = await makeAdmin();
    await api().post('/api/v1/contact').send({ name: 'Guest', email: 'g@example.com', subject: 'Help needed', message: 'I cannot find my booking confirmation.' });
    const firstSub = await api().post('/api/v1/public/newsletter').send({ email: 'sub.dup@example.com' });
    expect(firstSub.status).toBe(200);
    expect(firstSub.body.data).toMatchObject({ subscribed: true, alreadySubscribed: false });
    const dupSub = await api().post('/api/v1/public/newsletter').send({ email: 'sub.dup@example.com' });
    expect(dupSub.status).toBe(200);
    expect(dupSub.body.data).toMatchObject({ subscribed: true, alreadySubscribed: true });

    const list = await api().get('/api/v1/admin/contact-messages?status=new').set(bearer(a.token)); expect(list.body.data.length).toBeGreaterThanOrEqual(1);
    expect(list.body.data.some((m) => m.subject === 'Newsletter subscription')).toBe(false);
    const subs = await api().get('/api/v1/admin/newsletter').set(bearer(a.token));
    expect(subs.status).toBe(200);
    const subRow = subs.body.data.find((s) => s.email === 'sub.dup@example.com');
    expect(subRow).toBeTruthy();
    expect((await api().delete(`/api/v1/admin/newsletter/${subRow._id}`).set(bearer(a.token))).status).toBe(200);

    const id = list.body.data[0]._id;
    const upd = await api().patch(`/api/v1/admin/contact-messages/${id}`).set(bearer(a.token)).send({ status: 'resolved', adminNote: 'Replied by email' });
    expect(upd.body.data).toMatchObject({ status: 'resolved', adminNote: 'Replied by email' });
    expect((await api().patch(`/api/v1/admin/contact-messages/${id}`).set(bearer(a.token)).send({ status: 'nonsense' })).status).toBe(400);
  });
});

describe('Hotel moderation authentication and actions', () => {
  it('uses an authenticated admin session for approval and publishing while retaining permission checks', async () => {
    const admin = await makeAdmin();
    const vendor = await makeVendor();
    const { hotel } = await makeHotel(vendor.vendor, {
      approvalStatus: 'pending',
      extra: { publiclyVisible: false },
    });
    const path = `/api/v1/admin/hotels/${hotel._id}`;

    expect((await api().post(`${path}/approve`)).status).toBe(401);
    expect((await api().post(`${path}/approve`).set(bearer(vendor.token))).status).toBe(403);

    const approved = await api().post(`${path}/approve`).set(bearer(admin.token));
    expect(approved.status).toBe(200);
    expect(approved.body.data.approvalStatus).toBe('approved');

    const published = await api()
      .patch(`${path}/visibility`)
      .set(bearer(admin.token))
      .send({ visible: true });
    expect(published.status).toBe(200);
    expect(published.body.data.publiclyVisible).toBe(true);

    const refreshed = await api().get('/api/v1/admin/hotels').set(bearer(admin.token));
    expect(refreshed.status).toBe(200);
    expect(refreshed.body.data.some((item) => item._id === String(hotel._id) && item.publiclyVisible)).toBe(true);
  });
});
