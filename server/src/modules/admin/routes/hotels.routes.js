import { Router } from 'express';
import { validate } from '../../../middlewares/validate.js';
import { adminGuard } from '../../../middlewares/auth.js';
import * as c from '../controllers/hotel.controller.js';
import * as v from '../validators/admin.validator.js';
import { idParam } from '../../../validators/common.js';

const r = Router();
r.get('/', ...adminGuard('hotels.view'), validate({ query: v.hotelList }), c.list);
r.get('/:id', ...adminGuard('hotels.view'), validate({ params: idParam }), c.detail);
r.post('/:id/approve', ...adminGuard('hotels.manage'), validate({ params: idParam }), c.approve);
r.post('/:id/reject', ...adminGuard('hotels.manage'), validate({ params: idParam, body: v.reasonBody }), c.reject);
r.post('/:id/suspend', ...adminGuard('hotels.manage'), validate({ params: idParam, body: v.reasonBody }), c.suspend);
r.post('/:id/reactivate', ...adminGuard('hotels.manage'), validate({ params: idParam }), c.reactivate);
r.patch('/:id/featured', ...adminGuard('hotels.manage'), validate({ params: idParam, body: v.featureBody }), c.feature);
r.patch('/:id/visibility', ...adminGuard('hotels.manage'), validate({ params: idParam, body: v.visibilityBody }), c.setPublicVisibility);
r.post('/:id/clear-review-flag', ...adminGuard('hotels.manage'), validate({ params: idParam }), c.clearReviewFlag);
export default r;
