import { api, bearer, futureDate, M } from './index.js';
import { mockGateway } from '../../src/modules/payments/providers/index.js';

export const stay = (hotel, room, over = {}) => ({ hotelId: String(hotel._id), roomId: String(room._id), checkIn: futureDate(10), checkOut: futureDate(12), rooms: 1, adults: 2, children: 0, ...over });
let n = 0;
export const book = (cust, body, key) => api().post('/api/v1/bookings').set(bearer(cust.token)).set('Idempotency-Key', key || `test-key-${Date.now()}-${n++}-${Math.random().toString(36).slice(2)}`).send(body);
/** Plays the customer's side at the gateway, then reports the result to our verify endpoint. */
export async function payAndVerify(cust, bookingRes, { status = 'captured' } = {}) {
  const orderId = bookingRes.body.data.payment.orderId;
  const sim = mockGateway.simulatePayment(orderId, { status });
  const res = await api().post('/api/v1/payments/verify').set(bearer(cust.token)).send({ razorpay_order_id: orderId, razorpay_payment_id: sim.paymentId, razorpay_signature: sim.signature });
  return { res, sim };
}
export const bookAndPay = async (cust, body) => { const b = await book(cust, body); const p = await payAndVerify(cust, b); return { b, p, id: b.body.data.booking.id }; };
export const invRow = (roomId, d) => M.RoomInventory.findOne({ roomId, date: new Date(`${futureDate(d)}T00:00:00Z`) }).lean();

import { CANCELLATION_PRESETS } from '../../src/constants/index.js';
export const POLICY = (type) => ({ type, rules: CANCELLATION_PRESETS[type] });
export const feeOf = (b) => b.body.data.booking.price.platformFee;
export const totalOf = (b) => b.body.data.booking.price.totalAmount;
export const cancelAs = (cust, id, reason = 'Plans changed') => api().post(`/api/v1/bookings/${id}/cancel`).set(bearer(cust.token)).send({ reason });
