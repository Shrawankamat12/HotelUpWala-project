// Runs before every test file: fixed, safe, test-only configuration (never real secrets).
import crypto from 'node:crypto';
process.env.NODE_ENV = 'test';
// TEST_STANDALONE=1 + TEST_MONGODB_BASE points the suite at a standalone mongod (no replica set) to exercise the non-transactional fallback paths.
const rs = process.env.TEST_STANDALONE ? '' : '?replicaSet=rs0';
process.env.MONGODB_URI = `${process.env.TEST_MONGODB_BASE || 'mongodb://127.0.0.1:27017'}/hw_test_${crypto.randomBytes(4).toString('hex')}${rs}`;
process.env.JWT_ACCESS_SECRET = 'test-access-secret-test-access-secret-0123456789';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-test-refresh-secret-0123456789';
process.env.COOKIE_SECRET = 'test-cookie-secret-test-cookie-secret-0123456789';
process.env.PAYMENT_PROVIDER = 'mock';
process.env.SMS_PROVIDER = 'console';
process.env.ENABLE_JOBS = 'false';
process.env.CLIENT_URL = 'http://localhost:5173';
process.env.VENDOR_CLIENT_URL = 'http://localhost:5174';
process.env.EMAIL_HOST = '';
process.env.EMAIL_USER = '';
process.env.EMAIL_PASSWORD = '';
process.env.RAZORPAY_WEBHOOK_SECRET = 'whsec_test_webhook_secret';
