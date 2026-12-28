import { asyncHandler } from '../../../utils/asyncHandler.js';
import { ok, paginated } from '../../../utils/response.js';
import ApiError from '../../../utils/ApiError.js';
import { Hotel, Vendor, Room, Category, Amenity } from '../../../models/index.js';
import { escapeRegex } from '../../../utils/slug.js';
import { normalizePolicy } from '../../../utils/policy.js';
import { assertUniqueProperty } from '../../hotels/services/propertyIdentity.js';
import { notify } from '../../notifications/services/notification.service.js';
import { audit } from '../../audit/services/audit.service.js';
import { decisionEmail } from '../../../templates/email.js';
import { deleteFile } from '../../../services/storageService.js';
import { HOTEL_STATUS, VENDOR_STATUS } from '../../../constants/index.js';

export const list = asyncHandler(async (req, res) => {
  const { page, limit, q, status, city, vendorId, featured, reviewFlag } = req.valid.query;
  const filter = { deletedAt: null, ...(status && { approvalStatus: status }), ...(city && { cityKey: city.toLowerCase() }), ...(vendorId && { vendorId }), ...(featured !== undefined && { featured }), ...(reviewFlag !== undefined && { reviewFlag }) };
  if (q) filter.hotelName = { $regex: escapeRegex(q), $options: 'i' };
  const [items, total] = await Promise.all([
    Hotel.find(filter).sort({ submittedAt: -1, createdAt: -1 }).skip((page - 1) * limit).limit(limit).populate('vendorId', 'businessName approvalStatus').populate('category', 'name').select('-images.publicId').lean(),
    Hotel.countDocuments(filter),
  ]);
  paginated(res, items, { page, limit, total });
});

export const detail = asyncHandler(async (req, res) => {
  const h = await Hotel.findById(req.valid.params.id).populate('vendorId', 'businessName ownerName businessEmail businessMobile approvalStatus').populate('category amenities', 'name');
  if (!h) throw ApiError.notFound('Hotel not found');
  ok(res, { hotel: h, rooms: await Room.find({ hotelId: h._id, deletedAt: null }) });
});

async function transition(req, res, { to, allowedFrom, action, apply, message }) {
  const h = await Hotel.findById(req.valid.params.id);
  if (!h || h.deletedAt) throw ApiError.notFound('Hotel not found');
  if (!allowedFrom.includes(h.approvalStatus)) throw ApiError.conflict(`Cannot ${action} a hotel that is ${h.approvalStatus}`, 'INVALID_STATE');
  const vendor = await Vendor.findById(h.vendorId);
  if (to === HOTEL_STATUS.APPROVED && vendor.approvalStatus !== VENDOR_STATUS.APPROVED) throw ApiError.unprocessable('The vendor must be approved before its hotels can go live', 'VENDOR_NOT_APPROVED');
  if (to === HOTEL_STATUS.APPROVED && h.privacyPolicyRequired && !h.privacyPolicy?.content) {
    throw ApiError.conflict('Review and approve this property’s Privacy Policy before approving the listing', 'PRIVACY_POLICY_REVIEW_REQUIRED');
  }
  const before = h.approvalStatus;
  h.approvalStatus = to; apply?.(h, req.valid.body || {});
  h.approvalHistory.push({ status: to, actor: req.user._id, reason: req.valid.body?.reason });
  await h.save();
  await audit(req, { action: `hotel.${action}`, entityType: 'Hotel', entityId: h._id, before: { approvalStatus: before }, after: { approvalStatus: to }, summary: req.valid.body?.reason });
  const msg = message(h, req.valid.body || {});
  await notify(vendor.userId, { type: `hotel_${action}`, title: `${h.hotelName}: ${to}`, message: msg, data: { hotelId: h._id }, email: (u) => decisionEmail({ name: u.name, subject: `${h.hotelName} - ${to}`, message: msg }) });
  ok(res, { id: h._id, approvalStatus: h.approvalStatus });
}
export const approve = asyncHandler(async (req, res) => transition(req, res, {
  to: HOTEL_STATUS.APPROVED, allowedFrom: [HOTEL_STATUS.PENDING], action: 'approve',
  apply: (h) => { h.approvedAt = new Date(); h.approvedBy = req.user._id; h.rejectionReason = undefined; h.reviewFlag = false; h.vendorActive = true; }, message: (h) => `${h.hotelName} is now live on HotelUpWala.`,
}));
export const reject = asyncHandler(async (req, res) => transition(req, res, {
  to: HOTEL_STATUS.REJECTED, allowedFrom: [HOTEL_STATUS.PENDING], action: 'reject', apply: (h, b) => { h.rejectionReason = b.reason; }, message: (h, b) => `${h.hotelName} was not approved: ${b.reason}`,
}));
export const suspend = asyncHandler(async (req, res) => transition(req, res, {
  to: HOTEL_STATUS.SUSPENDED, allowedFrom: [HOTEL_STATUS.APPROVED], action: 'suspend', apply: (h, b) => { h.suspensionReason = b.reason; }, message: (h, b) => `${h.hotelName} was suspended: ${b.reason}`,
}));
export const reactivate = asyncHandler(async (req, res) => transition(req, res, {
  to: HOTEL_STATUS.APPROVED, allowedFrom: [HOTEL_STATUS.SUSPENDED], action: 'reactivate', apply: (h) => { h.suspensionReason = undefined; }, message: (h) => `${h.hotelName} is live again.`,
}));
export const feature = asyncHandler(async (req, res) => {
  const h = await Hotel.findById(req.valid.params.id);
  if (!h) throw ApiError.notFound('Hotel not found');
  if (req.valid.body.featured) {
    const eligible = h.approvalStatus === HOTEL_STATUS.APPROVED
      && h.isActive
      && h.vendorActive
      && h.publiclyVisible !== false
      && !h.deletedAt;
    if (!eligible) throw ApiError.conflict('Only approved, active, publicly visible properties can be featured', 'HOTEL_NOT_FEATUREABLE');
  }
  const before = { featured: h.featured, featuredOrder: h.featuredOrder };
  h.featured = req.valid.body.featured;
  if (h.featured && req.valid.body.order !== undefined) h.featuredOrder = req.valid.body.order;
  await h.save();
  await audit(req, { action: h.featured ? 'hotel.feature' : 'hotel.unfeature', entityType: 'Hotel', entityId: h._id, before, after: { featured: h.featured, featuredOrder: h.featuredOrder } });
  ok(res, { id: h._id, featured: h.featured, featuredOrder: h.featuredOrder });
});
export const setPublicVisibility = asyncHandler(async (req, res) => {
  const h = await Hotel.findById(req.valid.params.id);
  if (!h || h.deletedAt) throw ApiError.notFound('Hotel not found');
  const { visible } = req.valid.body;
  if (visible && (
    h.approvalStatus !== HOTEL_STATUS.APPROVED
    || !h.isActive
    || !h.vendorActive
  )) {
    throw ApiError.conflict('Only approved, active properties from active vendors can be made public', 'HOTEL_NOT_PUBLICABLE');
  }
  const before = h.publiclyVisible !== false;
  h.publiclyVisible = visible;
  if (!visible) h.featured = false;
  await h.save();
  await audit(req, {
    action: visible ? 'hotel.publish' : 'hotel.hide',
    entityType: 'Hotel',
    entityId: h._id,
    before: { publiclyVisible: before },
    after: { publiclyVisible: visible },
  });
  ok(res, { id: h._id, publiclyVisible: h.publiclyVisible, featured: h.featured });
});
export const clearReviewFlag = asyncHandler(async (req, res) => {
  const h = await Hotel.findByIdAndUpdate(req.valid.params.id, { $set: { reviewFlag: false } }, { returnDocument: 'after' });
  if (!h) throw ApiError.notFound('Hotel not found');
  await audit(req, { action: 'hotel.review_flag.clear', entityType: 'Hotel', entityId: h._id });
  ok(res, { id: h._id, reviewFlag: false });
});

export const updateHotel = asyncHandler(async (req, res) => {
  const h = await Hotel.findById(req.valid.params.id);
  if (!h || h.deletedAt) throw ApiError.notFound('Hotel not found');
  const changes = req.valid.body;
  if (changes.hotelName !== undefined || changes.city !== undefined || changes.state !== undefined) {
    h.identityKey = await assertUniqueProperty({ ...h.toObject(), ...changes, address: h.address }, h._id);
  }
  const before = Object.fromEntries(Object.keys(changes).map((key) => [key, h[key]]));
  Object.assign(h, changes);
  await h.save();
  await audit(req, { action: 'hotel.admin_update', entityType: 'Hotel', entityId: h._id, before, after: changes });
  ok(res, h);
});

export const listChangeRequests = asyncHandler(async (_req, res) => {
  const hotels = await Hotel.find({
    deletedAt: null,
    $or: [{ 'changeRequests.status': 'pending' }, { 'privacyPolicyVersions.status': 'pending' }],
  }).populate('vendorId', 'businessName').sort({ updatedAt: -1 }).lean();
  const items = [];
  for (const hotel of hotels) {
    for (const request of hotel.changeRequests || []) {
      if (request.status === 'pending') {
        items.push({
          type: 'property_change',
          hotel: { id: hotel._id, hotelName: hotel.hotelName, city: hotel.city, vendorName: hotel.vendorId?.businessName },
          request,
          policy: request.privacyPolicyVersion
            ? hotel.privacyPolicyVersions.find((version) => version.version === request.privacyPolicyVersion)
            : undefined,
        });
      }
    }
    for (const version of hotel.privacyPolicyVersions || []) {
      if (version.status === 'pending' && !version.changeRequestId) {
        items.push({
          type: 'privacy_policy',
          hotel: { id: hotel._id, hotelName: hotel.hotelName, city: hotel.city, vendorName: hotel.vendorId?.businessName },
          version,
        });
      }
    }
  }
  ok(res, items);
});

async function validateAdminRefs(changes) {
  if (changes.category && !(await Category.exists({ _id: changes.category, active: true }))) {
    throw ApiError.badRequest('Unknown category', 'INVALID_CATEGORY');
  }
  if (changes.amenities?.length) {
    const count = await Amenity.countDocuments({ _id: { $in: changes.amenities }, active: true });
    if (count !== new Set(changes.amenities.map(String)).size) throw ApiError.badRequest('Unknown amenity in list', 'INVALID_AMENITY');
  }
}

export const approvePrivacyPolicy = asyncHandler(async (req, res) => {
  const h = await Hotel.findById(req.valid.params.id);
  if (!h || h.deletedAt) throw ApiError.notFound('Hotel not found');
  const version = h.privacyPolicyVersions.find((entry) => entry.version === req.valid.params.version);
  if (!version) throw ApiError.notFound('Privacy Policy version not found');
  if (version.status !== 'pending' || version.changeRequestId) throw ApiError.conflict('This policy version is not awaiting independent review', 'INVALID_STATE');
  version.status = 'approved';
  version.reviewedAt = new Date();
  version.reviewedBy = req.user._id;
  version.rejectionReason = undefined;
  h.privacyPolicy = { content: version.content, version: version.version, approvedAt: version.reviewedAt, approvedBy: req.user._id };
  await h.save();
  await audit(req, { action: 'hotel.privacy_policy.approve', entityType: 'Hotel', entityId: h._id, after: { version: version.version } });
  const vendor = await Vendor.findById(h.vendorId);
  if (vendor?.userId) await notify(vendor.userId, { type: 'hotel_privacy_policy_approved', title: `${h.hotelName}: Privacy Policy approved`, message: `Privacy Policy version ${version.version} was approved.`, data: { hotelId: h._id } });
  ok(res, { hotelId: h._id, privacyPolicy: h.privacyPolicy });
});

export const rejectPrivacyPolicy = asyncHandler(async (req, res) => {
  const h = await Hotel.findById(req.valid.params.id);
  if (!h || h.deletedAt) throw ApiError.notFound('Hotel not found');
  const version = h.privacyPolicyVersions.find((entry) => entry.version === req.valid.params.version);
  if (!version) throw ApiError.notFound('Privacy Policy version not found');
  if (version.status !== 'pending' || version.changeRequestId) throw ApiError.conflict('This policy version is not awaiting independent review', 'INVALID_STATE');
  version.status = 'rejected';
  version.reviewedAt = new Date();
  version.reviewedBy = req.user._id;
  version.rejectionReason = req.valid.body.reason;
  await h.save();
  await audit(req, { action: 'hotel.privacy_policy.reject', entityType: 'Hotel', entityId: h._id, after: { version: version.version, reason: version.rejectionReason } });
  const vendor = await Vendor.findById(h.vendorId);
  if (vendor?.userId) await notify(vendor.userId, { type: 'hotel_privacy_policy_rejected', title: `${h.hotelName}: Privacy Policy needs changes`, message: `Privacy Policy version ${version.version} was rejected: ${version.rejectionReason}`, data: { hotelId: h._id } });
  ok(res, { hotelId: h._id, version: version.version, status: version.status });
});

export const decideChangeRequest = asyncHandler(async (req, res) => {
  const h = await Hotel.findById(req.valid.params.id);
  if (!h || h.deletedAt) throw ApiError.notFound('Hotel not found');
  const request = h.changeRequests.id(req.valid.params.requestId);
  if (!request) throw ApiError.notFound('Property change request not found');
  if (request.status !== 'pending') throw ApiError.conflict('This change request has already been reviewed', 'INVALID_STATE');
  const accepted = req.valid.params.decision === 'approve';
  const reason = req.valid.body?.reason;
  if (!accepted && !reason) throw ApiError.badRequest('A reason is required when rejecting changes', 'REASON_REQUIRED');
  if (accepted) {
    const changes = { ...(request.changes || {}) };
    await validateAdminRefs(changes);
    if (changes.hotelName !== undefined || changes.address !== undefined || changes.city !== undefined || changes.state !== undefined || changes.postalCode !== undefined) {
      h.identityKey = await assertUniqueProperty({ ...h.toObject(), ...changes, address: changes.address || h.address }, h._id);
    }
    const requestedImages = changes.images;
    delete changes.images;
    Object.assign(h, changes);
    if (requestedImages?.length) {
      requestedImages.forEach((image, index) => {
        image.isPrimary = h.images.length === 0 && index === 0;
        image.order = h.images.length + index;
        h.images.push(image);
      });
    }
    if (changes.cancellationPolicy) h.cancellationPolicy = normalizePolicy(changes.cancellationPolicy);
    if (request.privacyPolicyVersion) {
      const version = h.privacyPolicyVersions.find((entry) => entry.version === request.privacyPolicyVersion);
      if (!version || version.status !== 'pending') throw ApiError.conflict('The requested Privacy Policy version is no longer pending', 'INVALID_STATE');
      version.status = 'approved';
      version.reviewedAt = new Date();
      version.reviewedBy = req.user._id;
      version.rejectionReason = undefined;
      h.privacyPolicy = { content: version.content, version: version.version, approvedAt: version.reviewedAt, approvedBy: req.user._id };
    }
  } else if (request.privacyPolicyVersion) {
    const version = h.privacyPolicyVersions.find((entry) => entry.version === request.privacyPolicyVersion);
    if (version?.status === 'pending') {
      version.status = 'rejected';
      version.reviewedAt = new Date();
      version.reviewedBy = req.user._id;
      version.rejectionReason = reason;
    }
  }
  request.status = accepted ? 'approved' : 'rejected';
  request.reviewedAt = new Date();
  request.reviewedBy = req.user._id;
  request.rejectionReason = accepted ? undefined : reason;
  await h.save();
  if (!accepted) {
    for (const image of request.changes?.images || []) {
      if (image.publicId) await deleteFile({ storage: image.storage, publicId: image.publicId });
    }
  }
  const action = accepted ? 'approve' : 'reject';
  await audit(req, { action: `hotel.change_request.${action}`, entityType: 'Hotel', entityId: h._id, after: { requestId: request._id, status: request.status, reason: request.rejectionReason } });
  const vendor = await Vendor.findById(h.vendorId);
  if (vendor?.userId) {
    await notify(vendor.userId, {
      type: `hotel_change_${action}`, title: `${h.hotelName}: changes ${request.status}`,
      message: accepted ? 'Your requested property changes were approved.' : `Your requested property changes were rejected: ${request.rejectionReason}`,
      data: { hotelId: h._id },
    });
  }
  ok(res, { hotelId: h._id, requestId: request._id, status: request.status });
});
