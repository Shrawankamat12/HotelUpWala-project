import { asyncHandler } from '../../../utils/asyncHandler.js';
import { ok, created, paginated } from '../../../utils/response.js';
import ApiError from '../../../utils/ApiError.js';
import { Category, Amenity, City, Banner, CMSPage, Faq, Coupon, Hotel, Room } from '../../../models/index.js';
import { audit } from '../../audit/services/audit.service.js';
import { slugify, escapeRegex } from '../../../utils/slug.js';
import { sanitizeHtml } from '../../../utils/sanitizeHtml.js';
import { saveFile, deleteFile } from '../../../services/storageService.js';

/** Generic admin CRUD. Every mutation is audit-logged with before/after snapshots. */
function crud({ Model, entity, searchFields = ['name'], prepare = (d) => d, inUse, sort = { createdAt: -1 }, imageField }) {
  const find = async (id) => { const d = await Model.findById(id); if (!d) throw ApiError.notFound(`${entity} not found`); return d; };
  return {
    list: asyncHandler(async (req, res) => {
      const { page, limit, q, active } = req.valid.query;
      const f = {};
      if (active !== undefined) f[Model.schema.path('active') ? 'active' : 'published'] = active;
      if (q) f.$or = searchFields.map((k) => ({ [k]: { $regex: escapeRegex(q), $options: 'i' } }));
      const [items, total] = await Promise.all([Model.find(f).sort(sort).skip((page - 1) * limit).limit(limit).lean(), Model.countDocuments(f)]);
      paginated(res, items, { page, limit, total });
    }),
    get: asyncHandler(async (req, res) => ok(res, await find(req.valid.params.id))),
    create: asyncHandler(async (req, res) => {
      const doc = await Model.create({ ...prepare(req.valid.body), ...(Model.schema.path('updatedBy') && { updatedBy: req.user._id }) });
      await audit(req, { action: `${entity}.create`, entityType: entity, entityId: doc._id, after: doc.toObject() });
      created(res, doc);
    }),
    update: asyncHandler(async (req, res) => {
      const doc = await find(req.valid.params.id);
      const before = doc.toObject();
      doc.set(prepare(req.valid.body, true));
      if (Model.schema.path('updatedBy')) doc.updatedBy = req.user._id;
      await doc.save();
      await audit(req, { action: `${entity}.update`, entityType: entity, entityId: doc._id, before, after: doc.toObject() });
      ok(res, doc);
    }),
    remove: asyncHandler(async (req, res) => {
      const doc = await find(req.valid.params.id);
      if (inUse && await inUse(doc)) throw ApiError.conflict(`This ${entity} is in use. Deactivate it instead (active: false).`, 'IN_USE');
      await doc.deleteOne();
      await audit(req, { action: `${entity}.delete`, entityType: entity, entityId: doc._id, before: doc.toObject() });
      ok(res, { deleted: true });
    }),
    image: imageField && asyncHandler(async (req, res) => {
      const doc = await find(req.valid.params.id);
      const f = req.file;
      const saved = await saveFile({ buffer: f.buffer, mimetype: f.mimetype, originalName: f.originalname, folder: `content/${entity}`, visibility: 'public' });
      const old = doc[imageField]?.publicId;
      doc[imageField] = { url: saved.url, publicId: saved.publicId };
      await doc.save();
      if (old) await deleteFile({ storage: saved.storage, publicId: old });
      await audit(req, { action: `${entity}.image`, entityType: entity, entityId: doc._id });
      ok(res, doc[imageField]);
    }),
  };
}
const withSlug = (field) => (d, isUpdate) => ({ ...d, ...(d[field] && (!isUpdate || d.slug === undefined) && !d.slug ? { slug: slugify(d[field]) } : {}) });

export const categories = crud({ Model: Category, entity: 'category', prepare: withSlug('name'), inUse: (c) => Hotel.exists({ category: c._id }), sort: { order: 1 }, imageField: 'image' });
export const amenities = crud({ Model: Amenity, entity: 'amenity', prepare: withSlug('name'), inUse: async (a) => (await Hotel.exists({ amenities: a._id })) || (await Room.exists({ amenities: a._id })), sort: { order: 1 } });
export const cities = crud({ Model: City, entity: 'city', prepare: (d) => ({ ...d, ...(d.name ? { key: d.name.trim().toLowerCase() } : {}) }), inUse: (c) => Hotel.exists({ cityKey: c.key }), sort: { order: 1 }, imageField: 'image' });
export const banners = crud({ Model: Banner, entity: 'banner', searchFields: ['title'], sort: { placement: 1, order: 1 }, imageField: 'image' });
export const faqs = crud({ Model: Faq, entity: 'faq', searchFields: ['question', 'answer'], sort: { category: 1, order: 1 } });
export const coupons = crud({ Model: Coupon, entity: 'coupon', searchFields: ['code', 'title'], prepare: (d) => d });
export const cms = crud({
  Model: CMSPage, entity: 'cms_page', searchFields: ['title', 'slug'],
  prepare: (d) => ({ ...d, ...(d.title && !d.slug ? { slug: slugify(d.title) } : {}), ...(d.content !== undefined ? { content: sanitizeHtml(d.content) } : {}), ...(d.sections ? { sections: d.sections.map((s) => ({ ...s, body: s.body && sanitizeHtml(s.body) })) } : {}) }),
});
