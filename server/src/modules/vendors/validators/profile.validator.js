import { z } from 'zod';
import * as c from '../../../validators/common.js';

export const customerProfile = z.object({
  name: c.name.optional(), email: c.email.optional(), mobile: c.mobile.optional(),
  address: c.address.partial().optional(),
}).strict();

export const kycDetails = z.object({
  GSTIN: z.string().trim().toUpperCase().regex(/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/, 'Invalid GSTIN').optional(),
  pan: z.object({ nameOnPan: z.string().trim().min(2).max(100), number: z.string().trim().toUpperCase().regex(/^[A-Z]{5}\d{4}[A-Z]$/, 'Invalid PAN') }).optional(),
  bank: z.object({
    accountHolderName: z.string().trim().min(2).max(100),
    accountNumber: z.string().trim().regex(/^\d{9,18}$/, 'Account number must be 9-18 digits'),
    ifsc: z.string().trim().toUpperCase().regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, 'Invalid IFSC'),
    bankName: z.string().trim().min(2).max(100), branch: z.string().trim().max(100).optional(), upiId: z.string().trim().max(100).optional(),
  }).optional(),
}).strict();

export const vendorProfile = z.object({
  ownerName: z.string().trim().min(2).max(100).optional(), businessMobile: c.mobile.optional(), businessEmail: c.email.optional(), about: z.string().trim().max(1500).optional(),
  businessAddress: z.object({ line1: z.string().trim().max(200), line2: z.string().trim().max(200).optional(), city: z.string().trim().max(80), state: z.string().trim().max(80), postalCode: z.string().trim().max(10) }).partial().optional(),
}).strict();
