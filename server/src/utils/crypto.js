import crypto from 'node:crypto';
import env from '../config/env.js';

export const sha256 = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
export const hmacSha256 = (secret, data) => crypto.createHmac('sha256', secret).update(data).digest('hex');
export const randomToken = (bytes = 48) => crypto.randomBytes(bytes).toString('hex');
export const timingSafeEqualStr = (a, b) => {
  const A = Buffer.from(String(a)); const B = Buffer.from(String(b));
  return A.length === B.length && crypto.timingSafeEqual(A, B);
};
/** Numeric OTP using a CSPRNG. */
export const randomOtp = (len = 6) => String(crypto.randomInt(0, 10 ** len)).padStart(len, '0');
export const hashOtp = (otp, salt) => hmacSha256(env.JWT_ACCESS_SECRET, `${salt}:${otp}`);

// AES-256-GCM field encryption for bank details at rest.
const key = Buffer.from(env.ENCRYPTION_KEY, 'hex');
export function encrypt(plain) {
  if (plain === undefined || plain === null || plain === '') return undefined;
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key, iv);
  const enc = Buffer.concat([c.update(String(plain), 'utf8'), c.final()]);
  return `v1:${iv.toString('base64')}:${c.getAuthTag().toString('base64')}:${enc.toString('base64')}`;
}
export function decrypt(payload) {
  if (!payload) return undefined;
  const [v, iv, tag, data] = payload.split(':');
  if (v !== 'v1') throw new Error('Unsupported ciphertext version');
  const d = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'base64'));
  d.setAuthTag(Buffer.from(tag, 'base64'));
  return Buffer.concat([d.update(Buffer.from(data, 'base64')), d.final()]).toString('utf8');
}
export const maskTail = (s, keep = 4) => (s ? `${'•'.repeat(Math.max(0, String(s).length - keep))}${String(s).slice(-keep)}` : undefined);

const B32 = 'ABCDEFGHJKMNPQRSTVWXYZ23456789';
export const randomCode = (len = 8) => Array.from(crypto.randomBytes(len), (b) => B32[b % B32.length]).join('');
