


import mongoose from 'mongoose';
import { User } from './src/models/index.js';
const ADMIN_EMAIL = 'admin@demo.hotelupwala.test';

async function main() {
  console.log('\n===== HOTELUPWALA ADMIN RESET =====\n');

  const password = process.env.ADMIN_RESET_PASSWORD || '';

  if (
    Buffer.byteLength(password, 'utf8') < 16 ||
    Buffer.byteLength(password, 'utf8') > 72 ||
    !/[A-Za-z]/.test(password) ||
    !/[0-9]/.test(password)
  ) {
    throw new Error(
      'Password must be 16-72 bytes and contain letters and numbers.'
    );
  }

  if (process.env.CONFIRM_PRODUCTION_ADMIN_RESET !== 'YES') {
    throw new Error('Production confirmation missing. No changes made.');
  }

  if (process.env.NODE_ENV !== 'production') {
    throw new Error('Production environment required. No changes made.');
  }

  const mongoUri = process.env.MONGODB_URI;

  if (!mongoUri) {
    throw new Error('MONGODB_URI missing.');
  }

  await mongoose.connect(mongoUri);
  console.log('MongoDB connected.');

  const user = await User.findOne({
    email: ADMIN_EMAIL.toLowerCase()
  }).select('+password');

  if (!user) {
    throw new Error('Admin account not found. No changes made.');
  }

  console.log('Admin account found.');
  console.log('Role:', user.role);
  console.log('Status:', user.status);
  console.log('Super Admin:', user.isSuperAdmin);

  if (user.role !== 'admin') {
    throw new Error('Account role is not admin. No changes made.');
  }

  if (user.status !== 'active') {
    throw new Error('Admin account is not active. No changes made.');
  }

  user.password = password;
  user.failedLoginAttempts = 0;
  user.lockUntil = undefined;
  user.tokenVersion = (user.tokenVersion || 0) + 1;

  await user.save();

  console.log('\nSUCCESS: Admin password reset completed.');
  console.log('Admin:', ADMIN_EMAIL);
}

main()
  .catch(error => {
    console.error('\nRESET FAILED:', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect().catch(() => {});
    }
  });
