import crypto from 'node:crypto';
import { hmacSha256 } from '../../../utils/crypto.js';

/**
 * Mock payment gateway (development / automated tests ONLY - env.js refuses PAYMENT_PROVIDER=mock in production).
 * It mimics Razorpay's contract: orders, payments, HMAC-SHA256 checkout signatures, refunds.
 * Nothing here ever "auto-succeeds": a payment exists only after simulatePayment() is called, exactly as a real
 * customer action would create it at the gateway.
 */
export const MOCK_SECRET = 'mock_gateway_key_secret_dev_only';
const orders = new Map(); const payments = new Map(); const refunds = new Map();
const state = { failNextRefunds: 0, failNextOrders: 0 };
const id = (p) => `${p}_mock_${crypto.randomBytes(7).toString('hex')}`;

export const mock = {
  name: 'mock', keyId: 'rzp_mock_key',
  async createOrder({ amountPaise, currency = 'INR', receipt, notes }) {
    if (state.failNextOrders > 0) { state.failNextOrders -= 1; throw new Error('mock gateway: order creation failed'); }
    const o = { id: id('order'), amount: amountPaise, currency, receipt, notes, status: 'created' };
    orders.set(o.id, o); return o;
  },
  verifySignature(orderId, paymentId, signature) { return hmacSha256(MOCK_SECRET, `${orderId}|${paymentId}`) === signature; },
  async fetchPayment(paymentId) { const p = payments.get(paymentId); if (!p) throw new Error('mock gateway: payment not found'); return { ...p }; },
  async fetchOrderPayments(orderId) { return { items: [...payments.values()].filter((p) => p.order_id === orderId).map((p) => ({ ...p })) }; },
  async capture(paymentId) { const p = payments.get(paymentId); p.status = 'captured'; return { ...p }; },
  async refund(paymentId, { amountPaise, notes, receipt }) {
    if (state.failNextRefunds > 0) { state.failNextRefunds -= 1; throw new Error('mock gateway: refund rejected'); }
    const p = payments.get(paymentId); if (!p) throw new Error('mock gateway: payment not found');
    if (receipt && refunds.has(`r:${receipt}`)) return refunds.get(`r:${receipt}`); // gateway-side idempotency on receipt
    const r = { id: id('rfnd'), payment_id: paymentId, amount: amountPaise, notes, status: 'processed' };
    refunds.set(r.id, r); if (receipt) refunds.set(`r:${receipt}`, r); return r;
  },
  // ---- test controls (what the customer / Razorpay would do) ----
  simulatePayment(orderId, { status = 'captured', method = 'upi', amountPaise } = {}) {
    const o = orders.get(orderId); if (!o) throw new Error('mock gateway: unknown order');
    const p = { id: id('pay'), order_id: orderId, amount: amountPaise ?? o.amount, currency: o.currency, status, method, error_description: status === 'failed' ? 'Payment declined by bank' : undefined };
    payments.set(p.id, p);
    return { paymentId: p.id, signature: hmacSha256(MOCK_SECRET, `${orderId}|${p.id}`), payment: { ...p } };
  },
  failNextRefunds(n = 1) { state.failNextRefunds = n; },
  failNextOrders(n = 1) { state.failNextOrders = n; },
  reset() { orders.clear(); payments.clear(); refunds.clear(); state.failNextRefunds = 0; state.failNextOrders = 0; },
};
