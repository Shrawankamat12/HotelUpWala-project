import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import env from '../../../config/env.js';
import { RefreshToken } from '../../../models/index.js';
import { sha256 } from '../../../utils/crypto.js';
import ApiError from '../../../utils/ApiError.js';

const ISS = 'hotelupwala';
const toMs = (s) => { const m = /^(\d+)([smhd])$/.exec(s); if (!m) throw new Error(`Bad duration ${s}`); return Number(m[1]) * { s: 1e3, m: 6e4, h: 36e5, d: 864e5 }[m[2]]; };

export const COOKIE_PATHS = { customer: '/api/v1/auth', vendor: '/api/v1/vendor/auth', admin: '/api/v1/admin/auth' };
export const cookieName = (aud) => `hw_rt_${aud}`;
export const cookieOptions = (aud) => ({
  httpOnly: true, secure: env.isProd, sameSite: 'strict', path: COOKIE_PATHS[aud], maxAge: toMs(env.REFRESH_TOKEN_EXPIRY),
});

export const signAccessToken = (user, familyId) => jwt.sign(
  { role: user.role, tv: user.tokenVersion, sid: familyId },
  env.JWT_ACCESS_SECRET, { subject: String(user._id), issuer: ISS, expiresIn: env.ACCESS_TOKEN_EXPIRY },
);
export const verifyAccessToken = (token) => jwt.verify(token, env.JWT_ACCESS_SECRET, { issuer: ISS });

const signRefresh = (userId, familyId, audience) => jwt.sign(
  { fam: familyId, aud: audience, jti: crypto.randomUUID() },
  env.JWT_REFRESH_SECRET, { subject: String(userId), issuer: ISS, expiresIn: env.REFRESH_TOKEN_EXPIRY },
);

/** Start a new session (login). Returns { accessToken, refreshToken } - the refresh token goes into an httpOnly cookie only. */
export async function startSession(user, audience, req) {
  const familyId = crypto.randomUUID();
  const refreshToken = signRefresh(user._id, familyId, audience);
  await RefreshToken.create({
    userId: user._id, familyId, tokenHash: sha256(refreshToken), audience,
    expiresAt: new Date(Date.now() + toMs(env.REFRESH_TOKEN_EXPIRY)), userAgent: req?.get?.('user-agent')?.slice(0, 300), ip: req?.ip,
  });
  return { accessToken: signAccessToken(user, familyId), refreshToken };
}

/** Rotate: the presented token is retired and a new one issued. Re-use of a retired token revokes the whole family. */
export async function rotateSession(presented, audience, req, loadUser) {
  let payload;
  try { payload = jwt.verify(presented, env.JWT_REFRESH_SECRET, { issuer: ISS }); } catch { throw ApiError.unauthorized('Invalid or expired refresh token', 'INVALID_REFRESH_TOKEN'); }
  if (payload.aud !== audience) throw ApiError.unauthorized('Invalid refresh token', 'INVALID_REFRESH_TOKEN');
  const hash = sha256(presented);
  const doc = await RefreshToken.findOne({ tokenHash: hash });
  if (!doc) throw ApiError.unauthorized('Invalid refresh token', 'INVALID_REFRESH_TOKEN');
  if (doc.revokedAt) {
    // A retired token came back: assume theft and kill every token of this login.
    await RefreshToken.updateMany({ familyId: doc.familyId, revokedAt: null }, { $set: { revokedAt: new Date(), revokedReason: 'reuse_detected' } });
    throw ApiError.unauthorized('Refresh token reuse detected. Please sign in again.', 'REFRESH_REUSE');
  }
  const user = await loadUser(doc.userId);
  const newToken = signRefresh(doc.userId, doc.familyId, audience);
  // Atomic retire: only one concurrent request can win the rotation.
  const retired = await RefreshToken.updateOne({ _id: doc._id, revokedAt: null }, { $set: { revokedAt: new Date(), revokedReason: 'rotated', replacedByHash: sha256(newToken) } });
  if (retired.modifiedCount !== 1) throw ApiError.unauthorized('Refresh token already used', 'REFRESH_REUSE');
  await RefreshToken.create({
    userId: doc.userId, familyId: doc.familyId, tokenHash: sha256(newToken), audience, expiresAt: doc.expiresAt,
    userAgent: req?.get?.('user-agent')?.slice(0, 300), ip: req?.ip,
  });
  return { user, accessToken: signAccessToken(user, doc.familyId), refreshToken: newToken };
}

export async function revokeFamily(familyId, reason = 'logout') {
  await RefreshToken.updateMany({ familyId, revokedAt: null }, { $set: { revokedAt: new Date(), revokedReason: reason } });
}
export async function revokeFamilyByToken(token, reason = 'logout') {
  if (!token) return;
  const doc = await RefreshToken.findOne({ tokenHash: sha256(token) }).lean();
  if (doc) await revokeFamily(doc.familyId, reason);
}
export async function revokeAllForUser(userId, reason = 'revoke_all') {
  await RefreshToken.updateMany({ userId, revokedAt: null }, { $set: { revokedAt: new Date(), revokedReason: reason } });
}
export const sessionActive = (familyId) => RefreshToken.exists({ familyId, revokedAt: null, expiresAt: { $gt: new Date() } });
