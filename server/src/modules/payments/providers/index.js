import env from '../../../config/env.js';
import { razorpay } from './razorpay.js';
import { mock, MOCK_SECRET } from './mock.js';
import { hmacSha256, timingSafeEqualStr } from '../../../utils/crypto.js';
import ApiError from '../../../utils/ApiError.js';
import { logPaymentGatewaySelection } from '../paymentDiagnostics.js';

let selectedProviderLogged = false;
export const getGateway = () => {
  const gateway = env.PAYMENT_PROVIDER === 'mock' ? mock : razorpay;
  if (!selectedProviderLogged) {
    logPaymentGatewaySelection(gateway.name);
    selectedProviderLogged = true;
  }
  return gateway;
};

/** Webhook authenticity: HMAC-SHA256 of the EXACT raw request body with the webhook secret (X-Razorpay-Signature). */
export function verifyWebhookSignature(rawBody, signature) {
  if (!env.RAZORPAY_WEBHOOK_SECRET) throw ApiError.unavailable('Webhook secret not configured', 'WEBHOOK_NOT_CONFIGURED');
  if (!rawBody || !signature) return false;
  return timingSafeEqualStr(hmacSha256(env.RAZORPAY_WEBHOOK_SECRET, rawBody), String(signature));
}
export const signWebhookForTests = (rawBody) => hmacSha256(env.RAZORPAY_WEBHOOK_SECRET, rawBody);
export { mock as mockGateway, MOCK_SECRET };
