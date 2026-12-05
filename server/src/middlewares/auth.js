import { User, Vendor } from '../models/index.js';
import { verifyAccessToken, sessionActive } from '../modules/auth/services/token.service.js';
import ApiError from '../utils/ApiError.js';
import { ROLES, USER_STATUS, VENDOR_STATUS } from '../constants/index.js';

const USER_FIELDS = 'name email mobile role status statusReason tokenVersion permissions isSuperAdmin emailVerified mobileVerified profileImage';

async function resolve(req) {
  const h = req.get('authorization') || '';
  const [scheme, token] = h.split(' ');
  if (scheme !== 'Bearer' || !token) return null;
  let p;
  try { p = verifyAccessToken(token); } catch (e) { throw ApiError.unauthorized(e.name === 'TokenExpiredError' ? 'Access token expired' : 'Invalid access token', e.name === 'TokenExpiredError' ? 'TOKEN_EXPIRED' : 'INVALID_TOKEN'); }
  const user = await User.findById(p.sub).select(USER_FIELDS).lean();
  if (!user || user.tokenVersion !== p.tv) throw ApiError.unauthorized('Session is no longer valid', 'SESSION_REVOKED');
  if (!(await sessionActive(p.sid))) throw ApiError.unauthorized('Session has been signed out', 'SESSION_REVOKED');
  if (user.status !== USER_STATUS.ACTIVE) throw ApiError.forbidden(`Your account is ${user.status}. Contact support.`, 'ACCOUNT_NOT_ACTIVE');
  req.sessionId = p.sid;
  return user;
}

export const authenticate = async (req, _res, next) => {
  try { const u = await resolve(req); if (!u) throw ApiError.unauthorized(); req.user = u; next(); } catch (e) { next(e); }
};
export const optionalAuth = async (req, _res, next) => {
  try { const u = await resolve(req); if (u) req.user = u; next(); } catch (e) { next(e); }
};

/** Role gate. Always chain after authenticate. */
export const authorize = (...roles) => (req, _res, next) => (req.user && roles.includes(req.user.role) ? next() : next(ApiError.forbidden('Your role cannot access this resource', 'ROLE_FORBIDDEN')));

/** Admin permission gate; super admins pass. */
export const requirePermission = (...perms) => (req, _res, next) => {
  const u = req.user;
  if (!u || u.role !== ROLES.ADMIN) return next(ApiError.forbidden('Admin access required', 'ROLE_FORBIDDEN'));
  if (u.isSuperAdmin || perms.every((p) => u.permissions?.includes(p))) return next();
  return next(ApiError.forbidden(`Missing permission: ${perms.join(', ')}`, 'PERMISSION_DENIED'));
};

/** Attach req.vendor for the authenticated vendor user. The vendor id is ALWAYS derived from the token, never from input. */
export const loadVendor = async (req, _res, next) => {
  try {
    if (!req.user.emailVerified && !req.user.mobileVerified) {
      throw ApiError.forbidden('Please verify your email or mobile before accessing the vendor portal.', 'UNVERIFIED_ACCOUNT');
    }
    const vendor = await Vendor.findOne({ userId: req.user._id });
    if (!vendor) throw ApiError.forbidden('No vendor profile for this account', 'NO_VENDOR_PROFILE');
    req.vendor = vendor; next();
  } catch (e) { next(e); }
};
export const requireApprovedVendor = (req, _res, next) => (req.vendor?.approvalStatus === VENDOR_STATUS.APPROVED
  ? next() : next(ApiError.forbidden(`Your vendor account is ${req.vendor?.approvalStatus}. Only approved vendors can use this feature.`, 'VENDOR_NOT_APPROVED')));

export const vendorGuard = [authenticate, authorize(ROLES.VENDOR), loadVendor];
export const approvedVendorGuard = [...vendorGuard, requireApprovedVendor];
export const adminGuard = (...perms) => [authenticate, authorize(ROLES.ADMIN), ...(perms.length ? [requirePermission(...perms)] : [])];
