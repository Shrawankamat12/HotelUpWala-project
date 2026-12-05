import { OTPVerification } from '../../../models/index.js';
import { randomOtp, hashOtp, timingSafeEqualStr, randomToken } from '../../../utils/crypto.js';
import ApiError from '../../../utils/ApiError.js';
import { assertSmsEnabled, sendOtpSms } from '../../../services/sms/index.js';
import { sendMail } from '../../../services/emailService.js';
import { otpEmail } from '../../../templates/email.js';
import env from '../../../config/env.js';

const OTP_TTL_MIN = 10;
const RESEND_COOLDOWN_MS = 30_000;
const MAX_PER_HOUR = 5;

/** Create + deliver an OTP. Enforces a resend cooldown and an hourly cap per target. */
export async function sendOtp({ user, channel, purpose }) {
  if (channel === 'mobile') assertSmsEnabled();
  const target = channel === 'email' ? user.email : user.mobile;
  if (!target) throw ApiError.badRequest(`No ${channel} on this account`, 'NO_TARGET');
  const last = await OTPVerification.findOne({ target, purpose }).sort({ createdAt: -1 }).lean();
  if (last && Date.now() - new Date(last.lastSentAt).getTime() < RESEND_COOLDOWN_MS) {
    throw ApiError.tooMany('Please wait a few seconds before requesting another code', 'OTP_COOLDOWN');
  }
  const recent = await OTPVerification.countDocuments({ target, purpose, createdAt: { $gt: new Date(Date.now() - 3600_000) } });
  if (recent >= MAX_PER_HOUR) throw ApiError.tooMany('Too many codes requested. Try again in an hour.', 'OTP_HOURLY_LIMIT');

  // Only the newest code is valid.
  await OTPVerification.updateMany({ target, purpose, consumedAt: null }, { $set: { consumedAt: new Date() } });
  const otp = randomOtp(6);
  const salt = randomToken(8);
  const verification = await OTPVerification.create({ userId: user._id, channel, target, purpose, codeHash: hashOtp(otp, salt), salt, expiresAt: new Date(Date.now() + OTP_TTL_MIN * 60_000), resendCount: recent });
  if (channel === 'mobile') await sendOtpSms(target, otp);
  else {
    const delivery = await sendMail({ to: target, ...otpEmail({ name: user.name, otp, minutes: OTP_TTL_MIN }) });
    if (!delivery.sent) {
      await OTPVerification.updateOne({ _id: verification._id, consumedAt: null }, { $set: { consumedAt: new Date() } });
      throw ApiError.unavailable('Email verification is temporarily unavailable. Please try again later.', 'EMAIL_DELIVERY_UNAVAILABLE');
    }
  }
  return {
    channel,
    expiresInMinutes: OTP_TTL_MIN,
    resendAfterSeconds: RESEND_COOLDOWN_MS / 1000,
  };
}

/** Verify a code: expiry, attempt limit and one-time use are all enforced atomically in the database. */
export async function verifyOtp({ target, purpose, otp }) {
  const rec = await OTPVerification.findOne({ target, purpose, consumedAt: null, expiresAt: { $gt: new Date() } }).sort({ createdAt: -1 });
  if (!rec) throw ApiError.badRequest('Invalid or expired code', 'OTP_INVALID');
  const bumped = await OTPVerification.findOneAndUpdate(
    { _id: rec._id, consumedAt: null, attempts: { $lt: rec.maxAttempts } }, { $inc: { attempts: 1 } }, { returnDocument: 'after' });
  if (!bumped) throw ApiError.tooMany('Too many wrong attempts. Request a new code.', 'OTP_ATTEMPTS_EXCEEDED');
  if (!timingSafeEqualStr(hashOtp(otp, rec.salt), rec.codeHash)) {
    throw ApiError.badRequest(`Invalid code. ${Math.max(0, rec.maxAttempts - bumped.attempts)} attempts left.`, 'OTP_INVALID');
  }
  const used = await OTPVerification.updateOne({ _id: rec._id, consumedAt: null }, { $set: { consumedAt: new Date() } });
  if (used.modifiedCount !== 1) throw ApiError.badRequest('Code already used', 'OTP_INVALID');
  return rec;
}
