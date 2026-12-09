import { Router } from 'express';
import { validate } from '../../../middlewares/validate.js';
import { adminGuard } from '../../../middlewares/auth.js';
import { uploadImage, requireFiles } from '../../../middlewares/upload.js';
import * as content from '../controllers/content.controller.js';
import * as sys from '../controllers/system.controller.js';
import * as eng from '../../engagement/controllers/engagement.controller.js';
import * as cv from '../validators/content.validator.js';
import * as sv from '../validators/system.validator.js';
import * as ev from '../../engagement/validators/engagement.validator.js';
import { idParam, pageQuery } from '../../../validators/common.js';

const r = Router();
// ---- content management: categories, amenities, cities, banners, FAQs, CMS pages (content.manage) and coupons (coupons.manage)
const mount = (path, h, perm, key, { image = false } = {}) => {
  const g = adminGuard(perm); const s = cv.schemas[key];
  r.get(`/${path}`, ...g, validate({ query: cv.listQuery }), h.list);
  r.get(`/${path}/:id`, ...g, validate({ params: idParam }), h.get);
  r.post(`/${path}`, ...g, validate({ body: s.create }), h.create);
  r.patch(`/${path}/:id`, ...g, validate({ params: idParam, body: s.update }), h.update);
  r.delete(`/${path}/:id`, ...g, validate({ params: idParam }), h.remove);
  if (image) {
    r.post(`/${path}/:id/image`, ...g, validate({ params: idParam }), ...uploadImage('image'), requireFiles, h.image);
    r.delete(`/${path}/:id/image`, ...g, validate({ params: idParam }), h.removeImage);
  }
};
mount('categories', content.categories, 'content.manage', 'category', { image: true });
mount('amenities', content.amenities, 'content.manage', 'amenity');
mount('cities', content.cities, 'content.manage', 'city', { image: true });
mount('banners', content.banners, 'content.manage', 'banner', { image: true });
mount('faqs', content.faqs, 'content.manage', 'faq');
mount('cms-pages', content.cms, 'content.manage', 'cms', { image: true });
mount('coupons', content.coupons, 'coupons.manage', 'coupon');

// ---- reviews moderation
r.get('/reviews', ...adminGuard('content.manage'), validate({ query: ev.adminReviewQuery }), eng.adminReviews);
r.post('/reviews/:id/approve', ...adminGuard('content.manage'), validate({ params: idParam, body: ev.moderateBody }), eng.moderateReview('approved'));
r.post('/reviews/:id/reject', ...adminGuard('content.manage'), validate({ params: idParam, body: ev.moderateBody }), eng.moderateReview('rejected'));

// ---- inbox & newsletter
r.get('/contact-messages', ...adminGuard('support.manage'), validate({ query: sv.contactQuery }), sys.contactMessages);
r.patch('/contact-messages/:id', ...adminGuard('support.manage'), validate({ params: idParam, body: sv.contactUpdate }), sys.updateContact);
r.get('/newsletter', ...adminGuard('content.manage'), validate({ query: sv.newsletterQuery }), sys.newsletterSubscribers);
r.delete('/newsletter/:id', ...adminGuard('content.manage'), validate({ params: idParam }), sys.removeNewsletterSubscriber);
r.get('/support/tickets', ...adminGuard('support.manage'), validate({ query: sv.adminTicketQuery }), sys.tickets);
r.get('/support/tickets/:id', ...adminGuard('support.manage'), validate({ params: idParam }), sys.ticketDetail);
r.post('/support/tickets/:id/messages', ...adminGuard('support.manage'), validate({ params: idParam, body: ev.messageBody }), sys.ticketReply);
r.patch('/support/tickets/:id', ...adminGuard('support.manage'), validate({ params: idParam, body: sv.ticketUpdateBody }), sys.ticketUpdate);

// ---- notifications, settings, commission, audit, roles
r.post('/notifications/broadcast', ...adminGuard('notifications.manage'), validate({ body: sv.broadcastBody }), sys.broadcast);
r.get('/notifications/announcements', ...adminGuard('notifications.manage'), validate({ query: pageQuery }), sys.sentAnnouncements);
r.get('/settings', ...adminGuard('settings.manage'), sys.getSettingsH);
r.patch('/settings', ...adminGuard('settings.manage'), validate({ body: sv.settingsBody }), sys.patchSettings);
r.patch('/finance/commission', ...adminGuard('finance.commission'), validate({ body: sv.commissionBody }), sys.setDefaultCommission);
r.get('/audit-logs', ...adminGuard('audit.view'), validate({ query: sv.auditQuery }), sys.auditLogs);
r.get('/permissions', ...adminGuard('admins.manage'), sys.permissions);
r.get('/admins', ...adminGuard('admins.manage'), validate({ query: pageQuery }), sys.listAdmins);
r.post('/admins', ...adminGuard('admins.manage'), validate({ body: sv.createAdminBody }), sys.createAdmin);
r.patch('/admins/:id', ...adminGuard('admins.manage'), validate({ params: idParam, body: sv.updateAdminBody }), sys.updateAdmin);
r.get('/users/verification-status', ...adminGuard('admins.manage'), validate({ query: sv.userVerificationQuery }), sys.userVerificationStatus);
r.post('/users/verify-email', ...adminGuard('admins.manage'), validate({ body: sv.verifyUserEmailBody }), sys.verifyUserEmail);
export default r;
