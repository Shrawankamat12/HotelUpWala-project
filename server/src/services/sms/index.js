import env from '../../config/env.js';
import logger from '../../config/logger.js';
import ApiError from '../../utils/ApiError.js';

/** Captured only when SMS_PROVIDER=console (development / tests). Never populated in production. */
export const smsOutbox = [];
export const PHONE_VERIFICATION_UNAVAILABLE = 'Phone verification is temporarily unavailable. Please try again later.';

export function assertSmsEnabled() {
  if (!env.SMS_ENABLED) throw ApiError.unavailable(PHONE_VERIFICATION_UNAVAILABLE, 'SMS_DISABLED');
}

async function viaMsg91(mobile, otp) {
  if (!env.MSG91_AUTH_KEY || !env.MSG91_TEMPLATE_ID) throw new Error('MSG91 is not configured (MSG91_AUTH_KEY / MSG91_TEMPLATE_ID)');
  const url = new URL('https://control.msg91.com/api/v5/otp');
  url.searchParams.set('template_id', env.MSG91_TEMPLATE_ID);
  url.searchParams.set('mobile', `91${mobile}`);
  url.searchParams.set('otp', otp);
  const res = await fetch(url, { method: 'POST', headers: { authkey: env.MSG91_AUTH_KEY, 'Content-Type': 'application/json' }, body: '{}', signal: AbortSignal.timeout(8000) });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.type === 'error') throw new Error(`MSG91 rejected the request: ${body.message || res.status}`);
  return { provider: 'msg91', id: body.request_id };
}

export async function sendOtpSms(mobile, otp) {
  assertSmsEnabled();
  if (env.SMS_PROVIDER === 'msg91') return viaMsg91(mobile, otp);
  smsOutbox.push({ mobile, otp, at: new Date() });
  if (smsOutbox.length > 200) smsOutbox.shift();
  if (!env.isTest) logger.warn(`[sms:console] OTP for ${mobile} is ${otp} (SMS_PROVIDER=console - development only)`);
  return { provider: 'console' };
}
