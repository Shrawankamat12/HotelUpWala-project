import Razorpay from 'razorpay';
import env from '../../../config/env.js';
import { hmacSha256, timingSafeEqualStr } from '../../../utils/crypto.js';
import ApiError from '../../../utils/ApiError.js';
import { logPaymentGatewayFailure, logPaymentGatewayInitialization } from '../paymentDiagnostics.js';

let client = null;
const sdk = () => {
  if (!env.razorpayConfigured) {
    logPaymentGatewayFailure('initialize', 'razorpay', new Error('Razorpay credentials are not configured'));
    throw ApiError.unavailable('Online payments are not configured on this server (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET)', 'PAYMENT_NOT_CONFIGURED');
  }
  if (!client) {
    try {
      client = new Razorpay({ key_id: env.RAZORPAY_KEY_ID, key_secret: env.RAZORPAY_KEY_SECRET });
      logPaymentGatewayInitialization(env.RAZORPAY_KEY_ID.startsWith('rzp_live_') ? 'live' : 'test_or_unknown');
    } catch (error) {
      logPaymentGatewayFailure('initialize', 'razorpay', error);
      throw ApiError.unavailable('Online payment gateway could not be initialized.', 'GATEWAY_INITIALIZATION_FAILED');
    }
  }
  return client;
};

/** Thin wrapper over the official Razorpay SDK. Signature checks are done locally with HMAC-SHA256 as Razorpay documents. */
export const razorpay = {
  name: 'razorpay',
  get keyId() { return env.RAZORPAY_KEY_ID; },
  async createOrder({ amountPaise, currency = 'INR', receipt, notes }) { return sdk().orders.create({ amount: amountPaise, currency, receipt, notes, payment_capture: 1 }); },
  verifySignature(orderId, paymentId, signature) {
    if (!env.razorpayConfigured) throw ApiError.unavailable('Payments not configured', 'PAYMENT_NOT_CONFIGURED');
    return timingSafeEqualStr(hmacSha256(env.RAZORPAY_KEY_SECRET, `${orderId}|${paymentId}`), String(signature));
  },
  async fetchPayment(paymentId) { return sdk().payments.fetch(paymentId); },
  async fetchOrderPayments(orderId) { return sdk().orders.fetchPayments(orderId); },
  async capture(paymentId, amountPaise, currency = 'INR') { return sdk().payments.capture(paymentId, amountPaise, currency); },
  async refund(paymentId, { amountPaise, notes, receipt }) { return sdk().payments.refund(paymentId, { amount: amountPaise, speed: 'normal', notes, receipt }); },
};
