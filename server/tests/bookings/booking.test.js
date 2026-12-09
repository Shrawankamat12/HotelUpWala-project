import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { startApp, stopApp, api, bearer, makeCustomer, makeVendor, makeAdmin, makeHotel, futureDate, M } from '../helpers/index.js';
import { stay, book, payAndVerify, bookAndPay, invRow } from '../helpers/booking.js';
import { mockGateway } from '../../src/modules/payments/providers/index.js';
import { expireHolds } from '../../src/modules/bookings/services/booking.service.js';
import { computeQuote } from '../../src/modules/bookings/services/pricing.service.js';
import { updateSettings } from '../../src/services/settingsService.js';

beforeAll(startApp); afterAll(stopApp);
beforeEach(() => mockGateway.reset());

describe('Price calculation (server-side, never trusts the client)', () => {
  it('enforces guest limits per room and persists the validated room distribution', async () => {
    const vendor = await makeVendor();
    const customer = await makeCustomer();
    const { hotel, room } = await makeHotel(vendor.vendor, { totalRooms: 3 });
    const guests = [{ adults: 2, children: 1 }, { adults: 2, children: 0 }];
    const valid = stay(hotel, room, { rooms: 2, adults: 4, children: 1, roomGuests: guests });
    const quote = await api().post('/api/v1/bookings/quote').set(bearer(customer.token)).send(valid);
    expect(quote.status).toBe(200);
    expect(quote.body.data).toMatchObject({ rooms: 2, adults: 4, children: 1, roomGuests: guests });

    const invalidRequests = [
      { ...valid, rooms: 3, roomGuests: [...guests, { adults: 1, children: 0 }] },
      { ...valid, rooms: 1, adults: 4, children: 0, roomGuests: [{ adults: 4, children: 0 }] },
      { ...valid, rooms: 1, adults: 3, children: 1, roomGuests: [{ adults: 3, children: 1 }] },
      { ...valid, rooms: 1, adults: 2, children: 2, roomGuests: [{ adults: 2, children: 2 }] },
      { ...valid, adults: 3, children: 1 },
    ];
    for (const body of invalidRequests) {
      expect((await api().post('/api/v1/bookings/quote').set(bearer(customer.token)).send(body)).status).toBe(400);
      expect((await api().post('/api/v1/bookings').set(bearer(customer.token)).send(body)).status).toBe(400);
    }

    const created = await book(customer, valid);
    expect(created.status).toBe(201);
    expect(created.body.data.booking.roomGuests).toEqual(guests);
    expect((await M.Booking.findById(created.body.data.booking.id)).roomGuests).toEqual(guests);
  });

  it('computes room charges, extra guests, slab tax, platform fee, commission', async () => {
    const v = await makeVendor(); const c = await makeCustomer();
    const { hotel, room } = await makeHotel(v.vendor, { basePrice: 5000 });
    const q = await api().post('/api/v1/bookings/quote').set(bearer(c.token)).send(stay(hotel, room, { rooms: 2, adults: 4, children: 1 })); // 2 nights x 2 rooms, 5 guests (base occupancy 2 per room = 4 => 1 extra)
    expect(q.status).toBe(200);
    const d = q.body.data;
    expect(d.roomCharges).toBe(20000);            // 5000 x 2 rooms x 2 nights
    expect(d.extraGuests).toBe(1); expect(d.extraGuestCharges).toBe(1000); // 500 x 1 x 2 nights
    expect(d.subtotal).toBe(21000);
    expect(d.discount).toBe(0);
    // per-room nightly tariff = (10000 + 500) / 2 rooms = 5250 <= 7500 -> 5% slab (configurable default)
    expect(d.taxes).toBe(1050); expect(d.platformFee).toBe(0);
    expect(d.totalAmount).toBe(22050);
    expect(d.nights).toBe(2);
  });
  it('commission example: ₹5,000 at 15% = ₹750 commission, ₹4,250 to vendor', () => {
    const settings = { taxSlabs: [{ ratePercent: 0 }], platformFee: 0, platformFeeTaxPercent: 0, taxLabel: 'GST', version: 1 };
    const q = computeQuote({ rows: [{ date: new Date(), price: 5000, extraGuestPrice: 0 }], qty: 1, adults: 2, children: 0, room: { baseOccupancy: 2 }, settings, commissionPercent: 15, commissionSource: 'platform_default' });
    expect(q.totalAmount).toBe(5000); expect(q.commission.amount).toBe(750); expect(q.commission.vendorNet).toBe(4250);
  });
  it('rejects capacity overflow, bad dates, unavailable rooms; ignores client-supplied prices', async () => {
    const v = await makeVendor(); const c = await makeCustomer(); const { hotel, room } = await makeHotel(v.vendor, { totalRooms: 1 });
    const post = (b) => api().post('/api/v1/bookings/quote').set(bearer(c.token)).send(b);
    expect((await post(stay(hotel, room, { adults: 6 }))).body.error.code).toBe('CAPACITY_EXCEEDED');
    expect((await post(stay(hotel, room, { rooms: 2 }))).body.error.code).toBe('ROOM_UNAVAILABLE');
    expect((await post(stay(hotel, room, { checkIn: futureDate(5), checkOut: futureDate(5) }))).status).toBe(400);
    expect((await post(stay(hotel, room, { checkIn: '2020-01-01', checkOut: '2020-01-02' }))).status).toBe(400);
    expect((await post(stay(hotel, room, { checkIn: futureDate(5), checkOut: futureDate(60) }))).status).toBe(400); // > max stay
    expect((await post({ ...stay(hotel, room), totalAmount: 1, price: 1 })).status).toBe(400);                     // unknown (price) fields rejected
    expect((await api().post('/api/v1/bookings/quote').send(stay(hotel, room))).status).toBe(401);
  });
  it('date-wise pricing flows into the quote', async () => {
    const v = await makeVendor(); const c = await makeCustomer(); const { hotel, room } = await makeHotel(v.vendor, { basePrice: 4000 });
    await api().put(`/api/v1/vendor/rooms/${room._id}/inventory`).set(bearer(v.token)).send({ from: futureDate(11), to: futureDate(11), price: 9000 });
    const q = (await api().post('/api/v1/bookings/quote').set(bearer(c.token)).send(stay(hotel, room))).body.data; // nights 10 and 11
    expect(q.nightly.map((n) => n.price)).toEqual([4000, 9000]); expect(q.roomCharges).toBe(13000);
  });
});

describe('Coupons: limits, minimum amount, maximum discount', () => {
  it('applies percentage coupons with max cap, enforces minimum amount, validity, first-booking, weekend-only', async () => {
    const v = await makeVendor(); const c = await makeCustomer(); const { hotel, room } = await makeHotel(v.vendor, { basePrice: 10000 });
    await M.Coupon.create([
      { code: 'TEN', discountType: 'percentage', value: 10, maxDiscount: 1500, minBookingAmount: 5000 },
      { code: 'FLAT500', discountType: 'flat', value: 500 },
      { code: 'BIGMIN', discountType: 'flat', value: 100, minBookingAmount: 999999 },
      { code: 'OLD', discountType: 'flat', value: 100, validTill: new Date(Date.now() - 86400000) },
      { code: 'OFF', discountType: 'flat', value: 100, active: false },
      { code: 'LATE', discountType: 'flat', value: 100, validFrom: new Date(Date.now() + 86400000 * 5) },
    ]);
    const q = (code) => api().post('/api/v1/bookings/quote').set(bearer(c.token)).send(stay(hotel, room, { couponCode: code }));
    expect((await q('TEN')).body.data.discount).toBe(1500);          // 10% of 20000 = 2000 -> capped at 1500
    expect((await q('ten')).body.data.discount).toBe(1500);          // case-insensitive
    expect((await q('FLAT500')).body.data.discount).toBe(500);
    for (const [code, c2] of [['BIGMIN', 'COUPON_MIN_AMOUNT'], ['OLD', 'COUPON_INVALID'], ['OFF', 'COUPON_INVALID'], ['LATE', 'COUPON_INVALID'], ['NOPE', 'COUPON_INVALID']]) {
      const r = await q(code); expect(r.status, code).toBe(422); expect(r.body.error.code).toBe(c2);
    }
    const flat = (await q('FLAT500')).body.data;
    expect(flat.totalAmount).toBe(23010);   // 20000 - 500 discount + 18% on 19500 (tariff 9750/room/night > 7500 slab), no platform fee
    const val = await api().post('/api/v1/coupons/validate').set(bearer(c.token)).send(stay(hotel, room, { couponCode: 'FLAT500' }));
    expect(val.body.data.discount).toBe(500);
  });
  it('total usage limit and per-user limit are race-proof; released holds give the coupon back', async () => {
    const v = await makeVendor(); const { hotel, room } = await makeHotel(v.vendor, { basePrice: 3000, totalRooms: 10 });
    await M.Coupon.create({ code: 'ONLY2', discountType: 'flat', value: 100, usageLimit: 2, perUserLimit: 5 });
    const custs = await Promise.all([makeCustomer(), makeCustomer(), makeCustomer(), makeCustomer()]);
    const res = await Promise.all(custs.map((c, i) => book(c, stay(hotel, room, { couponCode: 'ONLY2', checkIn: futureDate(20 + i), checkOut: futureDate(22 + i) }))));
    expect(res.filter((r) => r.status === 201).length).toBe(2);
    expect(res.filter((r) => r.status === 422).every((r) => r.body.error.code === 'COUPON_LIMIT_REACHED')).toBe(true);
    expect((await M.Coupon.findOne({ code: 'ONLY2' })).usedCount).toBe(2);
    // the failed attempts must not have leaked inventory holds
    expect(await M.Booking.countDocuments({ bookingStatus: 'payment_pending' })).toBe(2);
    const reserved = (await M.RoomInventory.aggregate([{ $match: { roomId: room._id } }, { $group: { _id: null, r: { $sum: '$reservedRooms' } } }]))[0].r;
    expect(reserved).toBe(4);                                         // 2 bookings x 2 nights
    // per-user limit
    await M.Coupon.create({ code: 'ONCE', discountType: 'flat', value: 100, perUserLimit: 1 });
    const u = await makeCustomer();
    expect((await book(u, stay(hotel, room, { couponCode: 'ONCE', checkIn: futureDate(30), checkOut: futureDate(31) }))).status).toBe(201);
    const again = await book(u, stay(hotel, room, { couponCode: 'ONCE', checkIn: futureDate(33), checkOut: futureDate(34) }));
    expect(again.status).toBe(422);
    // expiring the hold gives the coupon back
    await M.Booking.updateMany({ holdExpiresAt: { $ne: null } }, { $set: { holdExpiresAt: new Date(Date.now() - 1000) } });
    await expireHolds();
    expect((await M.Coupon.findOne({ code: 'ONLY2' })).usedCount).toBe(0);
    expect((await book(u, stay(hotel, room, { couponCode: 'ONCE', checkIn: futureDate(33), checkOut: futureDate(34) }))).status).toBe(201);
  });
  it('first-booking-only and weekend-only coupons', async () => {
    const v = await makeVendor(); const { hotel, room } = await makeHotel(v.vendor, { basePrice: 6000, totalRooms: 10 });
    await M.Coupon.create([{ code: 'NEWUSER', discountType: 'percentage', value: 15, firstBookingOnly: true }, { code: 'WKND', discountType: 'percentage', value: 20, weekendOnly: true }]);
    const c = await makeCustomer();
    const fri = [...Array(14).keys()].map((i) => i + 20).find((i) => new Date(`${futureDate(i)}T00:00:00Z`).getUTCDay() === 5);   // a Friday
    const mon = [...Array(14).keys()].map((i) => i + 20).find((i) => new Date(`${futureDate(i)}T00:00:00Z`).getUTCDay() === 1);   // a Monday
    const qw = (a, b) => api().post('/api/v1/bookings/quote').set(bearer(c.token)).send(stay(hotel, room, { couponCode: 'WKND', checkIn: futureDate(a), checkOut: futureDate(b) }));
    expect((await qw(fri, fri + 1)).status).toBe(200); expect((await qw(mon, mon + 1)).status).toBe(422);
    expect((await api().post('/api/v1/bookings/quote').set(bearer(c.token)).send(stay(hotel, room, { couponCode: 'NEWUSER' }))).status).toBe(200);
    await bookAndPay(c, stay(hotel, room, { checkIn: futureDate(40), checkOut: futureDate(41) }));
    expect((await api().post('/api/v1/bookings/quote').set(bearer(c.token)).send(stay(hotel, room, { couponCode: 'NEWUSER' }))).status).toBe(422); // no longer a new customer
  });
});

describe('Booking creation, hold, payment confirmation', () => {
  it('creates a hold + order, confirms only after verified payment, commits inventory, issues invoice and ledger credit', async () => {
    const v = await makeVendor(); const c = await makeCustomer(); const { hotel, room } = await makeHotel(v.vendor, { totalRooms: 3, basePrice: 5000 });
    const b = await book(c, stay(hotel, room));
    expect(b.status).toBe(201);
    const bk = b.body.data.booking; expect(bk.bookingStatus).toBe('payment_pending'); expect(bk.paymentStatus).toBe('unpaid');
    expect(b.body.data.payment.orderId).toMatch(/^order_/); expect(b.body.data.payment.amount).toBe(Math.round(bk.price.totalAmount * 100));
    let r = await invRow(room._id, 10); expect([r.availableRooms, r.reservedRooms, r.bookedRooms]).toEqual([2, 1, 0]);
    expect((await api().get(`/api/v1/bookings/${bk.id}/invoice`).set(bearer(c.token))).status).toBe(409);   // no invoice before payment
    expect(await M.VendorLedger.countDocuments({ vendorId: v.vendor._id })).toBe(0);                          // nothing credited yet

    const { res } = await payAndVerify(c, b);
    expect(res.status).toBe(200); expect(res.body.data.booking.bookingStatus).toBe('confirmed'); expect(res.body.data.booking.paymentStatus).toBe('paid');
    r = await invRow(room._id, 10); expect([r.availableRooms, r.reservedRooms, r.bookedRooms]).toEqual([2, 0, 1]);
    const inv = await api().get(`/api/v1/bookings/${bk.id}/invoice`).set(bearer(c.token));
    expect(inv.status).toBe(200); expect(inv.body.data.invoiceNumber).toMatch(/^HUW-INV-\d{4}-\d{6}$/); expect(inv.body.data.totalAmount).toBe(bk.price.totalAmount);
    const led = await M.VendorLedger.find({ vendorId: v.vendor._id }).lean();
    expect(led.length).toBe(1); expect(led[0].type).toBe('booking_credit');
    const stored = await M.Booking.findById(bk.id);
    expect(led[0].pendingDelta).toBe(stored.commissionSnapshot.vendorNet);
    expect(stored.commissionSnapshot.percent).toBe(15);
    expect(stored.priceSnapshot.nightly.length).toBe(2);
    expect(await M.Commission.countDocuments({ bookingId: stored._id })).toBe(1);
    // verifying again is a harmless no-op
    const again = await payAndVerify(c, b);
    expect(again.res.status).toBe(200); expect(again.res.body.data.alreadyProcessed).toBe(true);
    expect(await M.VendorLedger.countDocuments({ vendorId: v.vendor._id })).toBe(1);
  });
  it('does NOT confirm on a forged signature, a mismatched amount, an unknown order, or someone else\'s order', async () => {
    const v = await makeVendor(); const c = await makeCustomer(); const other = await makeCustomer(); const { hotel, room } = await makeHotel(v.vendor);
    const b = await book(c, stay(hotel, room)); const orderId = b.body.data.payment.orderId;
    const sim = mockGateway.simulatePayment(orderId);
    const post = (cust, body) => api().post('/api/v1/payments/verify').set(bearer(cust.token)).send(body);
    expect((await post(c, { razorpay_order_id: orderId, razorpay_payment_id: sim.paymentId, razorpay_signature: 'f'.repeat(64) })).body.error.code).toBe('INVALID_SIGNATURE');
    expect((await post(other, { razorpay_order_id: orderId, razorpay_payment_id: sim.paymentId, razorpay_signature: sim.signature })).status).toBe(404);
    expect((await post(c, { razorpay_order_id: 'order_doesnotexist', razorpay_payment_id: sim.paymentId, razorpay_signature: sim.signature })).status).toBe(404);
    const cheap = mockGateway.simulatePayment(orderId, { amountPaise: 100 });          // gateway says only ₹1 was paid
    expect((await post(c, { razorpay_order_id: orderId, razorpay_payment_id: cheap.paymentId, razorpay_signature: cheap.signature })).body.error.code).toBe('PAYMENT_MISMATCH');
    expect((await M.Booking.findById(b.body.data.booking.id)).bookingStatus).toBe('payment_pending');
    expect((await M.Payment.findOne({ gatewayOrderId: orderId })).signatureVerified).toBe(false);
    const failed = mockGateway.simulatePayment(orderId, { status: 'failed' });
    expect((await post(c, { razorpay_order_id: orderId, razorpay_payment_id: failed.paymentId, razorpay_signature: failed.signature })).body.error.code).toBe('PAYMENT_FAILED');
    // the customer may retry on the same order and succeed
    const ok = await payAndVerify(c, b);
    expect(ok.res.body.data.booking.bookingStatus).toBe('confirmed');
  });
  it('idempotency: retrying the same request returns the same booking and holds inventory once', async () => {
    const v = await makeVendor(); const c = await makeCustomer(); const { hotel, room } = await makeHotel(v.vendor, { totalRooms: 5 });
    const body = stay(hotel, room);
    const [a, b2, c2] = await Promise.all([book(c, body, 'idem-key-12345'), book(c, body, 'idem-key-12345'), book(c, body, 'idem-key-12345')]);
    const ids = new Set([a, b2, c2].map((r) => r.body.data.booking.id));
    expect(ids.size).toBe(1);
    expect(await M.Booking.countDocuments({ customerId: c.user._id })).toBe(1);
    const r = await invRow(room._id, 10); expect([r.availableRooms, r.reservedRooms]).toEqual([4, 1]);   // exactly one room held
    const later = await book(c, body, 'idem-key-12345'); expect(later.status).toBe(200); expect(later.body.data.duplicate).toBe(true);
    expect(await M.Payment.countDocuments({ bookingId: [...ids][0] })).toBe(1);
  });
  it('two customers racing for the LAST room: exactly one wins, no overbooking', async () => {
    const v = await makeVendor(); const { hotel, room } = await makeHotel(v.vendor, { totalRooms: 1 });
    const [c1, c2, c3, c4] = await Promise.all([makeCustomer(), makeCustomer(), makeCustomer(), makeCustomer()]);
    const res = await Promise.all([c1, c2, c3, c4].map((c) => book(c, stay(hotel, room))));
    expect(res.filter((r) => r.status === 201).length).toBe(1);
    const losers = res.filter((r) => r.status !== 201);
    expect(losers.length).toBe(3); expect(losers.every((r) => r.status === 409 && r.body.error.code === 'ROOM_UNAVAILABLE')).toBe(true);
    for (const d of [10, 11]) { const r = await invRow(room._id, d); expect([r.availableRooms, r.reservedRooms, r.bookedRooms]).toEqual([0, 1, 0]); }
    expect(await M.Booking.countDocuments({ hotelId: hotel._id })).toBe(1);
    // overlapping (not identical) stays also conflict
    const late = await book(c1, stay(hotel, room, { checkIn: futureDate(11), checkOut: futureDate(13) }));
    expect(late.status).toBe(409);
    const adjacent = await book(c1, stay(hotel, room, { checkIn: futureDate(12), checkOut: futureDate(13) })); // check-in on the previous guest's departure day
    expect(adjacent.status).toBe(201);
  });
  it('stress: 25 customers, 5 rooms, overlapping dates => exactly 5 bookings and consistent inventory', async () => {
    const v = await makeVendor(); const { hotel, room } = await makeHotel(v.vendor, { totalRooms: 5 });
    const custs = await Promise.all(Array.from({ length: 25 }, () => makeCustomer()));
    const res = await Promise.all(custs.map((c) => book(c, stay(hotel, room, { checkIn: futureDate(15), checkOut: futureDate(17) }))));
    expect(res.filter((r) => r.status === 201).length).toBe(5);
    for (const d of [15, 16]) { const r = await invRow(room._id, d); expect([r.availableRooms, r.reservedRooms, r.totalRooms]).toEqual([0, 5, 5]); }
  });
});

describe('Expired inventory hold release', () => {
  it('releases unpaid holds after the timeout and frees the rooms for others', async () => {
    const v = await makeVendor(); const c = await makeCustomer(); const c2 = await makeCustomer(); const { hotel, room } = await makeHotel(v.vendor, { totalRooms: 1 });
    const b = await book(c, stay(hotel, room)); const id = b.body.data.booking.id;
    expect((await book(c2, stay(hotel, room))).status).toBe(409);                     // blocked while held
    expect(await expireHolds()).toMatchObject({ expired: 0 });                         // not due yet
    await M.Booking.updateOne({ _id: id }, { $set: { holdExpiresAt: new Date(Date.now() - 1000) } });
    expect(await expireHolds()).toMatchObject({ checked: 1, expired: 1 });
    expect((await M.Booking.findById(id)).bookingStatus).toBe('expired');
    const r = await invRow(room._id, 10); expect([r.availableRooms, r.reservedRooms]).toEqual([1, 0]);
    expect((await expireHolds()).expired).toBe(0);                                     // idempotent
    expect((await book(c2, stay(hotel, room))).status).toBe(201);                      // now bookable
    expect((await api().post('/api/v1/payments/orders').set(bearer(c.token)).send({ bookingId: id })).body.error.code).toBe('NOT_PAYABLE');
  });
  it('payment arriving AFTER expiry re-takes the rooms if free, else refunds automatically', async () => {
    const v = await makeVendor(); const c = await makeCustomer(); const c2 = await makeCustomer(); const { hotel, room } = await makeHotel(v.vendor, { totalRooms: 1 });
    // case A: rooms still free -> booking is confirmed
    const a = await book(c, stay(hotel, room)); await M.Booking.updateOne({ _id: a.body.data.booking.id }, { $set: { holdExpiresAt: new Date(Date.now() - 1000) } }); await expireHolds();
    const pa = await payAndVerify(c, a);
    expect(pa.res.status).toBe(200); expect(pa.res.body.data.booking.bookingStatus).toBe('confirmed');
    expect((await invRow(room._id, 10)).bookedRooms).toBe(1);
    // case B: someone else took the room meanwhile -> automatic full refund
    const b = await book(c2, stay(hotel, room, { checkIn: futureDate(20), checkOut: futureDate(21) })); await M.Booking.updateOne({ _id: b.body.data.booking.id }, { $set: { holdExpiresAt: new Date(Date.now() - 1000) } }); await expireHolds();
    const thief = await makeCustomer(); const t = await book(thief, stay(hotel, room, { checkIn: futureDate(20), checkOut: futureDate(21) })); expect(t.status).toBe(201);
    const pb = await payAndVerify(c2, b);
    expect(pb.res.status).toBe(200); expect(pb.res.body.data.note).toMatch(/refunded/);
    const refund = await M.Refund.findOne({ bookingId: b.body.data.booking.id });
    expect(refund.type).toBe('late_payment_no_inventory'); expect(refund.status).toBe('processed'); expect(refund.amount).toBe(b.body.data.booking.price.totalAmount);
    expect((await M.Booking.findById(b.body.data.booking.id)).bookingStatus).toBe('refunded');
    expect((await invRow(room._id, 20)).reservedRooms).toBe(1);                         // the thief's hold is intact
  });
});

describe('Unapproved / hidden hotels cannot be booked', () => {
  it('rejects bookings for non-public hotels and rooms', async () => {
    const v = await makeVendor(); const c = await makeCustomer();
    const { hotel: pend, room: pr } = await makeHotel(v.vendor, { approvalStatus: 'pending' });
    expect((await book(c, stay(pend, pr))).status).toBe(404);
    const { hotel, room } = await makeHotel(v.vendor);
    await M.Room.updateOne({ _id: room._id }, { active: false });
    expect((await book(c, stay(hotel, room))).status).toBe(404);
  });
});
