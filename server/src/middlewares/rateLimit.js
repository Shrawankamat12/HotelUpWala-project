import rateLimit from 'express-rate-limit';
import env from '../config/env.js';

const make = ({ windowMs, limit, code, message, keyGenerator }) => rateLimit({
  windowMs, limit, standardHeaders: 'draft-7', legacyHeaders: false,
  skip: () => env.isTest && process.env.TEST_RATE_LIMITS !== 'on',
  ...(keyGenerator ? { keyGenerator } : {}),
  handler: (req, res) => res.status(429).json({ success: false, error: { code, message } }),
});

export const globalLimiter = make({ windowMs: 15 * 60 * 1000, limit: 600, code: 'RATE_LIMITED', message: 'Too many requests, please slow down.' });
export const loginLimiter = make({ windowMs: 15 * 60 * 1000, limit: 10, code: 'LOGIN_RATE_LIMITED', message: 'Too many login attempts. Try again in 15 minutes.' });
export const otpLimiter = make({ windowMs: 15 * 60 * 1000, limit: 8, code: 'OTP_RATE_LIMITED', message: 'Too many OTP requests. Try again later.' });
export const authLimiter = make({ windowMs: 15 * 60 * 1000, limit: 30, code: 'RATE_LIMITED', message: 'Too many requests. Try again later.' });
export const publicFormLimiter = make({ windowMs: 60 * 60 * 1000, limit: 20, code: 'RATE_LIMITED', message: 'Too many submissions. Try again later.' });
