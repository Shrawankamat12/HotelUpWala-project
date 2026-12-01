import crypto from 'node:crypto';
import { connectDB, disconnectDB } from '../config/db.js';
import { User } from '../models/index.js';
import { ROLES, PERMISSIONS } from '../constants/index.js';
import { normalizeMobile } from '../utils/phone.js';


const email = (process.env.ADMIN_EMAIL || '').toLowerCase().trim();
const name = process.env.ADMIN_NAME || 'Super Admin';
const mobile = normalizeMobile(process.env.ADMIN_MOBILE);
if (!email) { console.error('ADMIN_EMAIL is required'); process.exit(1); }
const password = process.env.ADMIN_PASSWORD || crypto.randomBytes(12).toString('base64url');
if (password.length < 12) { console.error('ADMIN_PASSWORD must be at least 12 characters'); process.exit(1); }
try {
  await connectDB();
  if (await User.findOne({ email })) throw new Error('A user with this email already exists');
  await User.create({ name, email, mobile: mobile || undefined, password, role: ROLES.ADMIN, isSuperAdmin: true, permissions: [...PERMISSIONS], emailVerified: true, mobileVerified: Boolean(mobile) });
  console.log(`Super admin created: ${email}`);
  if (!process.env.ADMIN_PASSWORD) console.log(`Generated password (shown once): ${password}`);
} catch (e) { console.error(e.message); process.exitCode = 1; } finally { await disconnectDB(); }
