import { connectDB, disconnectDB } from '../config/db.js';
import env from '../config/env.js';
import { User } from '../models/index.js';
import { ROLES, PERMISSIONS } from '../constants/index.js';
import { normalizeMobile } from '../utils/phone.js';

const email = (process.env.ADMIN_EMAIL || '').toLowerCase().trim();
const name = process.env.ADMIN_NAME || 'Super Admin';
const mobile = normalizeMobile(process.env.ADMIN_MOBILE);
if (env.isProd) { console.error('create-admin is for non-production use; use setup:super-admin for production.'); process.exit(1); }
if (!email) { console.error('ADMIN_EMAIL is required'); process.exit(1); }
const password = process.env.ADMIN_PASSWORD || '';
if (!password) { console.error('ADMIN_PASSWORD is required'); process.exit(1); }
if (password.length < 12) { console.error('ADMIN_PASSWORD must be at least 12 characters'); process.exit(1); }
try {
  await connectDB();
  if (await User.findOne({ email })) throw new Error('A user with this email already exists');
  await User.create({ name, email, mobile: mobile || undefined, password, role: ROLES.ADMIN, isSuperAdmin: true, permissions: [...PERMISSIONS], emailVerified: true, mobileVerified: Boolean(mobile) });
  console.log(`Super admin created: ${email}`);
} catch {
  console.error('Admin creation failed. Credentials and database URI were not logged.');
  process.exitCode = 1;
} finally { await disconnectDB(); }
