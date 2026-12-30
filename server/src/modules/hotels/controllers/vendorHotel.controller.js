import { asyncHandler } from '../../../utils/asyncHandler.js';
import { ok, created, paginated } from '../../../utils/response.js';
import ApiError from '../../../utils/ApiError.js';
import { Hotel, Room, Category, Amenity, RoomInventory } from '../../../models/index.js';
import { slugify } from '../../../utils/slug.js';
import { normalizePolicy } from '../../../utils/policy.js';
import { saveFile, deleteFile } from '../../../services/storageService.js';
import { ensureInventory, updateDates } from '../../inventory/services/inventory.service.js';
import { refreshStartingPrice } from '../services/hotel.service.js';
import { notifyAdmins } from '../../notifications/services/notification.service.js';
import { audit } from '../../audit/services/audit.service.js';
import { getPagination } from '../../../utils/pagination.js';
import { addDays, todayIST, eachDay } from '../../../utils/dates.js';
import { getSettings } from '../../../services/settingsService.js';
import { HOTEL_STATUS } from '../../../constants/index.js';
import { escapeRegex } from '../../../utils/slug.js';
import { vendorOwnsHotel } from '../../../middlewares/auth.js';
import { ROLES } from '../../../constants/index.js';
import { assertUniqueProperty } from '../services/propertyIdentity.js';

const DAILY_ROOM_FIELDS = new Set(['basePrice', 'extraGuestPrice', 'totalRooms']);

function assertEditableListing(hotel) {
  if (![HOTEL_STATUS.DRAFT, HOTEL_STATUS.REJECTED].includes(hotel.approvalStatus)) {
    throw ApiError.conflict('Submitted properties cannot be changed directly. Submit a change request for admin approval.', 'PROPERTY_LOCKED');
  }
}

/** Object-level authorisation: a hotel is only ever loaded through the authenticated vendor's id. 404 (not 403) so existence is not leaked. */
export async function ownedHotel(req, id) {
  const h = await Hotel.findOne({ _id: id, vendorId: req.vendor._id, deletedAt: null });
  if (!h) throw ApiError.notFound('Hotel not found', 'HOTEL_NOT_FOUND');
  if (!vendorOwnsHotel(req, h._id)) throw ApiError.forbidden('This staff account is not assigned to this property', 'PROPERTY_ACCESS_DENIED');
  return h;
}
export async function ownedRoom(req, id) {
  const r = await Room.findOne({ _id: id, vendorId: req.vendor._id, deletedAt: null });
  if (!r) throw ApiError.notFound('Room not found', 'ROOM_NOT_FOUND');
  if (!vendorOwnsHotel(req, r.hotelId)) throw ApiError.forbidden('This staff account is not assigned to this property', 'PROPERTY_ACCESS_DENIED');
  return r;
}

async function uniqueSlug(name, city) {
  const base = slugify(`${name} ${city}`);
  for (let i = 0; i < 5; i += 1) {
    const slug = i === 0 ? base : `${base}-${crypto.randomBytes(2).toString('hex')}`;
    if (!(await Hotel.exists({ slug }))) return slug;
  }
  return `${base}-${crypto.randomBytes(4).toString('hex')}`;
}
async function assertRefs({ category, amenities }) {
  if (category && !(await Category.exists({ _id: category, active: true }))) throw ApiError.badRequest('Unknown category', 'INVALID_CATEGORY');
  if (amenities?.length) {
    const n = await Amenity.countDocuments({ _id: { $in: amenities }, active: true });
    if (n !== new Set(amenities.map(String)).size) throw ApiError.badRequest('Unknown amenity in list', 'INVALID_AMENITY');
  }
}

export const createHotel = asyncHandler(async (req, res) => {
  if (req.user.role === ROLES.VENDOR_STAFF) throw ApiError.forbidden('Staff accounts cannot create properties', 'STAFF_PROPERTY_CREATE_DENIED');
  const b = req.valid.body;
  await assertRefs(b);
  const hotel = await Hotel.create({
    ...b, identityKey: await assertUniqueProperty(b), vendorId: req.vendor._id,
    slug: await uniqueSlug(b.hotelName, b.city), cancellationPolicy: normalizePolicy(b.cancellationPolicy) || normalizePolicy({ type: 'free' }),
    approvalStatus: HOTEL_STATUS.DRAFT, privacyPolicyRequired: true, vendorActive: true, isActive: true,
    approvalHistory: [{ status: HOTEL_STATUS.DRAFT, actor: req.user._id }],
  }).catch((error) => {
    if (error?.code === 11000) throw ApiError.conflict('A property with the same name and address is already registered', 'DUPLICATE_PROPERTY');
    throw error;
  });
  created(res, hotel);
});

export const listHotels = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.valid.query);
  const { status, q, hotelId } = req.valid.query;
  if (req.user.role === ROLES.VENDOR_STAFF && hotelId && !vendorOwnsHotel(req, hotelId)) {
    throw ApiError.forbidden('This staff account is not assigned to this property', 'PROPERTY_ACCESS_DENIED');
  }
  const filter = {
    vendorId: req.vendor._id,
    deletedAt: null,
    ...(status ? { approvalStatus: status } : {}),
    ...(hotelId ? { _id: hotelId } : {}),
    ...(req.user.role === ROLES.VENDOR_STAFF && !hotelId ? { _id: { $in: req.user.assignedHotels || [] } } : {}),
  };
  if (q) {
    const rx = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ hotelName: rx }, { city: rx }, { state: rx }];
  }
  const [items, total] = await Promise.all([Hotel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).populate('category', 'name').lean(), Hotel.countDocuments(filter)]);
  const counts = await Room.aggregate([{ $match: { hotelId: { $in: items.map((i) => i._id) }, deletedAt: null, active: true } }, { $group: { _id: '$hotelId', roomTypes: { $sum: 1 }, totalRooms: { $sum: '$totalRooms' } } }]);
  const cm = new Map(counts.map((c) => [String(c._id), c]));
  paginated(res, items.map((h) => {
    const count = cm.get(String(h._id)) || {};
    const completion = [
      (h.description || '').length >= 50,
      (h.images || []).length >= 3,
      (count.roomTypes || 0) > 0,
      typeof h.latitude === 'number' && typeof h.longitude === 'number',
    ].filter(Boolean).length;
    return {
      ...h,
      activeRoomTypes: count.roomTypes || 0,
      totalRooms: count.totalRooms || 0,
      completion: { ready: completion, total: 4, percent: Math.round((completion / 4) * 100) },
    };
  }), { page, limit, total });
});

export const getHotel = asyncHandler(async (req, res) => {
  const h = await ownedHotel(req, req.valid.params.id);
  const rooms = await Room.find({ hotelId: h._id, deletedAt: null }).sort({ createdAt: 1 });
  ok(res, { hotel: h.toJSON(), rooms, approval: { status: h.approvalStatus, rejectionReason: h.rejectionReason, suspensionReason: h.suspensionReason, reviewFlag: h.reviewFlag } });
});

export const updateHotel = asyncHandler(async (req, res) => {
  const h = await ownedHotel(req, req.valid.params.id);
  if (h.approvalStatus === HOTEL_STATUS.SUSPENDED) throw ApiError.forbidden('This property is suspended. Contact support.', 'HOTEL_SUSPENDED');
  const b = req.valid.body;
  assertEditableListing(h);
  await assertRefs(b);
  if (b.hotelName !== undefined || b.address !== undefined || b.city !== undefined || b.state !== undefined || b.postalCode !== undefined) {
    h.identityKey = await assertUniqueProperty({ ...h.toObject(), ...b, address: b.address || h.address }, h._id);
  }
  const { cancellationPolicy, privacyPolicyDraft, ...rest } = b;
  Object.assign(h, rest);
  if (privacyPolicyDraft !== undefined) h.privacyPolicyDraft = privacyPolicyDraft;
  if (cancellationPolicy) h.cancellationPolicy = normalizePolicy(cancellationPolicy);
  if (b.hotelName || b.city) h.slug = h.slug; // slug is stable after creation (SEO); renames never break links
  await h.save();
  await audit(req, { action: 'hotel.update', entityType: 'Hotel', entityId: h._id, summary: 'Vendor updated draft property' });
  ok(res, h);
});

export const requestHotelChange = asyncHandler(async (req, res) => {
  if (req.user.role === ROLES.VENDOR_STAFF) throw ApiError.forbidden('Only the vendor owner can request sensitive property changes', 'STAFF_PROPERTY_CHANGE_DENIED');
  const h = await ownedHotel(req, req.valid.params.id);
  if (h.approvalStatus !== HOTEL_STATUS.APPROVED) throw ApiError.conflict('Change requests are only available for approved properties', 'INVALID_STATE');
  if (h.changeRequests.some((request) => request.status === 'pending')) {
    throw ApiError.conflict('There is already a property change request awaiting review', 'CHANGE_REQUEST_PENDING');
  }
  const changes = { ...req.valid.body.changes };
  const privacyPolicy = changes.privacyPolicy;
  delete changes.privacyPolicy;
  await assertRefs(changes);
  if (Object.keys(changes).length > 0 || privacyPolicy) {
    if (changes.hotelName !== undefined || changes.address !== undefined || changes.city !== undefined || changes.state !== undefined || changes.postalCode !== undefined) {
      await assertUniqueProperty({ ...h.toObject(), ...changes, address: changes.address || h.address }, h._id);
    }
    let privacyPolicyVersion;
    let pendingPolicy;
    if (privacyPolicy) {
      privacyPolicyVersion = (h.privacyPolicyVersions.reduce((max, entry) => Math.max(max, entry.version), 0)) + 1;
      pendingPolicy = h.privacyPolicyVersions.create({
        version: privacyPolicyVersion, content: privacyPolicy, status: 'pending',
        submittedAt: new Date(), submittedBy: req.user._id,
      });
      h.privacyPolicyVersions.push(pendingPolicy);
    }
    const request = h.changeRequests.create({
      changes, ...(privacyPolicyVersion ? { privacyPolicyVersion } : {}),
      submittedAt: new Date(), submittedBy: req.user._id,
    });
    h.changeRequests.push(request);
    if (pendingPolicy) pendingPolicy.changeRequestId = request._id;
    await h.save();
    await notifyAdmins({ type: 'hotel_change_requested', title: 'Property changes awaiting review', message: `${h.hotelName} submitted property changes`, data: { hotelId: h._id } });
    await audit(req, { action: 'hotel.change_request', entityType: 'Hotel', entityId: h._id, summary: 'Vendor submitted changes for approval', meta: { fields: Object.keys(changes), privacyPolicyVersion } });
    created(res, { status: 'pending', changeRequest: request });
    return;
  }
  throw ApiError.badRequest('At least one admin-reviewed property field or privacy policy is required', 'EMPTY_CHANGE_REQUEST');
});

export const requestHotelImageChange = asyncHandler(async (req, res) => {
  if (req.user.role === ROLES.VENDOR_STAFF) throw ApiError.forbidden('Only the vendor owner can request property photo changes', 'STAFF_PROPERTY_CHANGE_DENIED');
  const h = await ownedHotel(req, req.valid.params.id);
  if (h.approvalStatus !== HOTEL_STATUS.APPROVED) throw ApiError.conflict('Photo change requests are only available for approved properties', 'INVALID_STATE');
  if (h.changeRequests.some((request) => request.status === 'pending')) {
    throw ApiError.conflict('There is already a property change request awaiting review', 'CHANGE_REQUEST_PENDING');
  }
  if (h.images.length + req.files.length > 30) throw ApiError.badRequest('A hotel can have at most 30 images', 'TOO_MANY_IMAGES');
  const images = [];
  for (const file of req.files) {
    const saved = await saveFile({ buffer: file.buffer, mimetype: file.mimetype, originalName: file.originalname, folder: `hotels/${h._id}/change-requests`, visibility: 'public' });
    images.push({ url: saved.url, publicId: saved.publicId, storage: saved.storage, alt: h.hotelName, isPrimary: false, order: h.images.length + images.length });
  }
  const request = h.changeRequests.create({
    changes: { images },
    submittedAt: new Date(),
    submittedBy: req.user._id,
  });
  h.changeRequests.push(request);
  await h.save();
  await notifyAdmins({ type: 'hotel_change_requested', title: 'Property photos awaiting review', message: `${h.hotelName} submitted new photos for approval`, data: { hotelId: h._id } });
  await audit(req, { action: 'hotel.image_change_request', entityType: 'Hotel', entityId: h._id, summary: 'Vendor submitted photos for admin approval', meta: { imageCount: images.length } });
  created(res, { status: 'pending', changeRequest: request });
});

export const resubmitPrivacyPolicy = asyncHandler(async (req, res) => {
  if (req.user.role === ROLES.VENDOR_STAFF) throw ApiError.forbidden('Only the vendor owner can resubmit a Privacy Policy', 'STAFF_PROPERTY_CHANGE_DENIED');
  const h = await ownedHotel(req, req.valid.params.id);
  const latestPolicy = h.privacyPolicyVersions[h.privacyPolicyVersions.length - 1];
  if (h.approvalStatus !== HOTEL_STATUS.PENDING || latestPolicy?.status !== 'rejected' || latestPolicy.changeRequestId) {
    throw ApiError.conflict('Only a rejected initial Privacy Policy for a property under review can be resubmitted here', 'INVALID_STATE');
  }
  const version = h.privacyPolicyVersions.reduce((max, entry) => Math.max(max, entry.version), 0) + 1;
  h.privacyPolicyVersions.push({ version, content: req.valid.body.content, status: 'pending', submittedAt: new Date(), submittedBy: req.user._id });
  await h.save();
  await notifyAdmins({ type: 'hotel_privacy_policy_resubmitted', title: 'Hotel Privacy Policy resubmitted', message: `${h.hotelName} resubmitted its Privacy Policy`, data: { hotelId: h._id, version } });
  await audit(req, { action: 'hotel.privacy_policy.resubmit', entityType: 'Hotel', entityId: h._id, summary: `Submitted Privacy Policy version ${version}` });
  ok(res, { hotelId: h._id, version, status: 'pending' });
});

export const setActive = asyncHandler(async (req, res) => {
  const h = await ownedHotel(req, req.valid.params.id);
  h.isActive = req.valid.body.active;
  await h.save();
  ok(res, { id: h._id, isActive: h.isActive });
});

/** "Delete" = deactivate + soft delete. Existing bookings are untouched; the property disappears from search. */
export const deleteHotel = asyncHandler(async (req, res) => {
  const h = await ownedHotel(req, req.valid.params.id);
  assertEditableListing(h);
  h.isActive = false; h.deletedAt = new Date();
  h.identityKey = undefined;
  await h.save();
  await RoomInventory.updateMany({ hotelId: h._id, date: { $gte: todayIST() } }, { $set: { status: 'closed' } });
  await audit(req, { action: 'hotel.delete', entityType: 'Hotel', entityId: h._id, summary: 'Vendor deactivated hotel' });
  ok(res, { deleted: true });
});

export const uploadImages = asyncHandler(async (req, res) => {
  const h = await ownedHotel(req, req.valid.params.id);
  assertEditableListing(h);
  if (h.images.length + req.files.length > 30) throw ApiError.badRequest('A hotel can have at most 30 images', 'TOO_MANY_IMAGES');
  for (const f of req.files) {
    const s = await saveFile({ buffer: f.buffer, mimetype: f.mimetype, originalName: f.originalname, folder: `hotels/${h._id}`, visibility: 'public' });
    h.images.push({ url: s.url, publicId: s.publicId, storage: s.storage, alt: h.hotelName, isPrimary: h.images.length === 0, order: h.images.length });
  }
  await h.save();
  created(res, h.images);
});

export const deleteImage = asyncHandler(async (req, res) => {
  const h = await ownedHotel(req, req.valid.params.id);
  assertEditableListing(h);
  const img = h.images.id(req.valid.params.imageId);
  if (!img) throw ApiError.notFound('Image not found');
  await deleteFile({ storage: img.storage, publicId: img.publicId });
  const wasPrimary = img.isPrimary; img.deleteOne();
  if (wasPrimary && h.images.length) h.images[0].isPrimary = true;
  await h.save();
  ok(res, h.images);
});

export const arrangeImages = asyncHandler(async (req, res) => {
  const h = await ownedHotel(req, req.valid.params.id);
  assertEditableListing(h);
  const { order, primaryImageId, categories } = req.valid.body;
  for (const [id, category] of Object.entries(categories || {})) { const im = h.images.id(id); if (im) im.category = category; }
  if (order) order.forEach((id, i) => { const im = h.images.id(id); if (im) im.order = i; });
  if (primaryImageId) { if (!h.images.id(primaryImageId)) throw ApiError.notFound('Image not found'); h.images.forEach((im) => { im.isPrimary = String(im._id) === primaryImageId; }); }
  h.images.sort((a, b) => a.order - b.order);
  await h.save();
  ok(res, h.images);
});

export const submitForApproval = asyncHandler(async (req, res) => {
  const h = await ownedHotel(req, req.valid.params.id);
  if (![HOTEL_STATUS.DRAFT, HOTEL_STATUS.REJECTED].includes(h.approvalStatus)) throw ApiError.conflict(`A ${h.approvalStatus} property cannot be submitted`, 'INVALID_STATE');
  const missing = [];
  if (!h.description || h.description.length < 50) missing.push('description (min 50 characters)');
  if (h.images.length < 3) missing.push('at least 3 images');
  if (!(await Room.exists({ hotelId: h._id, active: true, deletedAt: null }))) missing.push('at least one active room type');
  if (typeof h.latitude !== 'number' || typeof h.longitude !== 'number') missing.push('map location (latitude/longitude)');
  if (!h.postalCode?.trim()) missing.push('PIN code');
  const latestPolicy = h.privacyPolicyVersions[h.privacyPolicyVersions.length - 1];
  const hasPolicyForSubmission = Boolean(
    (h.privacyPolicyDraft && h.privacyPolicyDraft.trim().length >= 20)
    || latestPolicy?.status === 'pending'
    || h.privacyPolicy?.content,
  );
  if (!hasPolicyForSubmission) missing.push('hotel Privacy Policy (min 20 characters)');
  if (missing.length) throw ApiError.unprocessable('Complete your listing before submitting', 'LISTING_INCOMPLETE', { missing });
  const approvedPolicyUnchanged = h.privacyPolicy?.content && h.privacyPolicyDraft === h.privacyPolicy.content;
  if (h.privacyPolicyDraft && !approvedPolicyUnchanged
    && (!latestPolicy || latestPolicy.status !== 'pending' || latestPolicy.content !== h.privacyPolicyDraft)) {
    const version = h.privacyPolicyVersions.reduce((max, entry) => Math.max(max, entry.version), 0) + 1;
    h.privacyPolicyVersions.push({ version, content: h.privacyPolicyDraft, status: 'pending', submittedAt: new Date(), submittedBy: req.user._id });
  }
  h.privacyPolicyDraft = undefined;
  h.approvalStatus = HOTEL_STATUS.PENDING; h.submittedAt = new Date(); h.rejectionReason = undefined;
  h.approvalHistory.push({ status: HOTEL_STATUS.PENDING, actor: req.user._id });
  await h.save();
  await notifyAdmins({ type: 'hotel_submitted', title: 'Hotel awaiting approval', message: `${h.hotelName} (${h.city}) was submitted for approval`, data: { hotelId: h._id } });
  await audit(req, { action: 'hotel.submit', entityType: 'Hotel', entityId: h._id, summary: 'Submitted for approval' });
  ok(res, { id: h._id, approvalStatus: h.approvalStatus });
});

// ---------------------------- rooms ----------------------------
export const createRoom = asyncHandler(async (req, res) => {
  const h = await ownedHotel(req, req.valid.params.hotelId);
  assertEditableListing(h);
  const b = req.valid.body;
  await assertRefs({ amenities: b.amenities });
  const { cancellationPolicy, ...rest } = b;
  const room = await Room.create({ ...rest, hotelId: h._id, vendorId: req.vendor._id, ...(cancellationPolicy ? { cancellationPolicy: normalizePolicy(cancellationPolicy) } : {}) });
  await ensureInventory(room);
  await refreshStartingPrice(h._id);
  created(res, room);
});

export const listRooms = asyncHandler(async (req, res) => {
  const h = await ownedHotel(req, req.valid.params.hotelId);
  ok(res, await Room.find({ hotelId: h._id, deletedAt: null }).sort({ createdAt: 1 }));
});
export const getRoom = asyncHandler(async (req, res) => ok(res, await ownedRoom(req, req.valid.params.id)));

export const updateRoom = asyncHandler(async (req, res) => {
  const room = await ownedRoom(req, req.valid.params.id);
  const { syncInventory, cancellationPolicy, ...b } = req.valid.body;
  const hotel = await ownedHotel(req, room.hotelId);
  if (![HOTEL_STATUS.DRAFT, HOTEL_STATUS.REJECTED].includes(hotel.approvalStatus)) {
    const forbiddenFields = Object.keys(req.valid.body).filter((key) => !DAILY_ROOM_FIELDS.has(key) && key !== 'syncInventory');
    if (forbiddenFields.length) throw ApiError.forbidden('Approved properties may only update room rates and capacity here', 'ROOM_DETAILS_LOCKED', { fields: forbiddenFields });
  }
  await assertRefs({ amenities: b.amenities });
  Object.assign(room, b);
  if (cancellationPolicy) room.cancellationPolicy = normalizePolicy(cancellationPolicy);
  await room.save();
  let sync;
  if (syncInventory && (b.totalRooms !== undefined || b.basePrice !== undefined || b.extraGuestPrice !== undefined)) {
    const s = await getSettings();
    const dates = eachDay(todayIST(), addDays(todayIST(), s.inventoryHorizonDays));
    sync = await updateDates(room, dates, { ...(b.totalRooms !== undefined && { totalRooms: b.totalRooms }), ...(b.basePrice !== undefined && { price: b.basePrice }), ...(b.extraGuestPrice !== undefined && { extraGuestPrice: b.extraGuestPrice }) });
  }
  await refreshStartingPrice(room.hotelId);
  ok(res, { room, inventorySync: sync && { updated: sync.updated, rejectedCount: sync.rejected.length } });
});

export const deleteRoom = asyncHandler(async (req, res) => {
  const room = await ownedRoom(req, req.valid.params.id);
  const hotel = await ownedHotel(req, room.hotelId);
  assertEditableListing(hotel);
  room.active = false; room.deletedAt = new Date(); await room.save();
  await RoomInventory.updateMany({ roomId: room._id, date: { $gte: todayIST() } }, { $set: { status: 'closed' } }); // stop-sell; existing bookings untouched
  await refreshStartingPrice(room.hotelId);
  ok(res, { deleted: true });
});

export const uploadRoomImages = asyncHandler(async (req, res) => {
  const room = await ownedRoom(req, req.valid.params.id);
  const hotel = await ownedHotel(req, room.hotelId);
  assertEditableListing(hotel);
  if (room.images.length + req.files.length > 15) throw ApiError.badRequest('A room can have at most 15 images', 'TOO_MANY_IMAGES');
  for (const f of req.files) {
    const s = await saveFile({ buffer: f.buffer, mimetype: f.mimetype, originalName: f.originalname, folder: `rooms/${room._id}`, visibility: 'public' });
    room.images.push({ url: s.url, publicId: s.publicId, storage: s.storage, alt: room.roomName, order: room.images.length });
  }
  await room.save();
  created(res, room.images);
});
export const deleteRoomImage = asyncHandler(async (req, res) => {
  const room = await ownedRoom(req, req.valid.params.id);
  const hotel = await ownedHotel(req, room.hotelId);
  assertEditableListing(hotel);
  const img = room.images.id(req.valid.params.imageId);
  if (!img) throw ApiError.notFound('Image not found');
  await deleteFile({ storage: img.storage, publicId: img.publicId });
  img.deleteOne(); await room.save();
  ok(res, room.images);
});