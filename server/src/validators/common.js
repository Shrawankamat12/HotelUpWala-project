import { z } from 'zod';
import { normalizeMobile } from '../utils/phone.js';

export const objectId = z.string().regex(/^[a-fA-F0-9]{24}$/, 'Invalid id');
export const email = z.string().trim().toLowerCase().max(254).pipe(z.email('Invalid email address'));
export const mobile = z.string().trim().transform((v, ctx) => {
  const n = normalizeMobile(v);
  if (!n) { ctx.addIssue({ code: 'custom', message: 'Enter a valid 10-digit Indian mobile number' }); return z.NEVER; }
  return n;
});
// bcrypt only uses the first 72 bytes, so cap there. Require a letter and a digit.
export const password = z.string().min(8, 'Password must be at least 8 characters').max(72, 'Password is too long')
  .refine((v) => /[A-Za-z]/.test(v) && /\d/.test(v), 'Password must contain at least one letter and one number');
export const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD');
export const name = z.string().trim().min(2, 'Name is too short').max(100);
export const boolish = z.preprocess((v) => (v === 'true' || v === true ? true : v === 'false' || v === false ? false : v === undefined ? undefined : v), z.boolean());
export const numish = z.coerce.number();
export const idParam = z.object({ id: objectId });
export const pageQuery = z.object({ page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(100).default(20) });
export const csvList = z.preprocess((v) => (typeof v === 'string' ? v.split(',').map((s) => s.trim()).filter(Boolean) : v), z.array(z.string()).max(30));
export const address = z.object({
  label: z.string().trim().max(40).optional(), line1: z.string().trim().min(3).max(200), line2: z.string().trim().max(200).optional(),
  city: z.string().trim().min(2).max(80), state: z.string().trim().min(2).max(80), postalCode: z.string().trim().regex(/^\d{6}$/, 'Enter a 6-digit PIN code'),
  country: z.string().trim().max(60).default('India'), isDefault: z.boolean().optional(),
});
export const searchText = z.string().trim().max(100);
