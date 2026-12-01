import { z } from 'zod';
import * as c from '../../../validators/common.js';
export const slugParam = z.object({ slug: z.string().trim().min(2).max(80).regex(/^[a-z0-9-]+$/i) });
export const bannerQuery = z.object({ placement: z.enum(['hero', 'offer', 'promo', 'footer']).optional() });
export const contactBody = z.object({ name: c.name, email: c.email, mobile: c.mobile.optional(), subject: z.string().trim().min(3).max(150), message: z.string().trim().min(10).max(3000) });
export const newsletterBody = z.object({ email: c.email });
export const reviewsQuery = z.object({ page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(50).default(10) });
