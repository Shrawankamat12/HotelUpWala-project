import { asyncHandler } from '../../../utils/asyncHandler.js';
import { ok, created } from '../../../utils/response.js';
import ApiError from '../../../utils/ApiError.js';
import { User } from '../../../models/index.js';
import { saveFile, deleteFile } from '../../../services/storageService.js';
import { sendOtp } from '../../auth/services/otp.service.js';
import { OTP_PURPOSE } from '../../../constants/index.js';

export const getProfile = asyncHandler(async (req, res) => ok(res, (await User.findById(req.user._id)).toJSON()));

export const updateProfile = asyncHandler(async (req, res) => {
  const b = req.valid.body;
  const user = await User.findById(req.user._id);
  const notices = [];
  if (b.name) user.name = b.name;
  if (b.address) user.address = { ...(user.address?.toObject?.() || {}), ...b.address };
  if (b.email && b.email !== user.email) { user.email = b.email; user.emailVerified = false; notices.push('email'); }
  if (b.mobile && b.mobile !== user.mobile) { user.mobile = b.mobile; user.mobileVerified = false; notices.push('mobile'); }
  try { await user.save(); } catch (e) {
    if (e.code === 11000) throw ApiError.conflict('That email or mobile is already in use', 'ALREADY_REGISTERED');
    throw e;
  }
  for (const channel of notices) await sendOtp({ user, channel, purpose: OTP_PURPOSE.VERIFY_CONTACT }).catch(() => {});
  ok(res, { user: user.toJSON(), verificationRequired: notices });
});

export const uploadProfileImage = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  const f = req.file;
  const saved = await saveFile({ buffer: f.buffer, mimetype: f.mimetype, originalName: f.originalname, folder: 'profiles', visibility: 'public' });
  const old = user.profileImage?.toObject?.() || user.profileImage;
  user.profileImage = {
    url: saved.url,
    publicId: saved.publicId,
    storage: saved.storage,
    resourceType: saved.resourceType,
  };
  await user.save();
  if (old?.publicId) {
    await deleteFile({
      storage: old.storage || saved.storage,
      publicId: old.publicId,
      resourceType: old.resourceType,
    });
  }
  ok(res, { user: user.toJSON(), profileImage: user.profileImage });
});

export const listAddresses = asyncHandler(async (req, res) => ok(res, (await User.findById(req.user._id).select('savedAddresses')).savedAddresses));

export const addAddress = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  const a = req.valid.body;
  if (a.isDefault || user.savedAddresses.length === 0) { user.savedAddresses.forEach((x) => { x.isDefault = false; }); a.isDefault = true; }
  user.savedAddresses.push(a);
  await user.save();
  created(res, user.savedAddresses.at(-1));
});

export const updateAddress = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  const addr = user.savedAddresses.id(req.valid.params.id);
  if (!addr) throw ApiError.notFound('Address not found');
  const a = req.valid.body;
  if (a.isDefault) user.savedAddresses.forEach((x) => { x.isDefault = false; });
  addr.set(a);
  await user.save();
  ok(res, addr);
});

export const deleteAddress = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  const addr = user.savedAddresses.id(req.valid.params.id);
  if (!addr) throw ApiError.notFound('Address not found');
  const wasDefault = addr.isDefault;
  addr.deleteOne();
  if (wasDefault && user.savedAddresses.length) user.savedAddresses[0].isDefault = true;
  await user.save();
  ok(res, { deleted: true });
});
