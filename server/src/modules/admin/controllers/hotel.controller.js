import { asyncHandler } from '../../../utils/asyncHandler.js';
import { ok, paginated } from '../../../utils/response.js';
import ApiError from '../../../utils/ApiError.js';
import { Hotel, Vendor, Room } from '../../../models/index.js';
import { escapeRegex } from '../../../utils/slug.js';
import { notify } from '../../notifications/services/notification.service.js';
import { audit } from '../../audit/services/audit.service.js';
import { decisionEmail } from '../../../templates/email.js';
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
  const before = h.approvalStatus;
  h.approvalStatus = to; apply?.(h, req.valid.body || {});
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
