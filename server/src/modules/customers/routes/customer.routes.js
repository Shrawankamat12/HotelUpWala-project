import { Router } from 'express';

import { validate } from '../../../middlewares/validate.js';
import { authenticate, authorize } from '../../../middlewares/auth.js';
import { uploadImage, requireFiles } from '../../../middlewares/upload.js';
import * as c from '../controllers/customer.controller.js';
import * as v from '../../vendors/validators/profile.validator.js';
import * as a from '../../auth/validators/auth.validator.js';
import { idParam } from '../../../validators/common.js';

const r = Router();
r.use(authenticate, authorize('customer'));
r.get('/profile', c.getProfile);
r.patch('/profile', validate({ body: v.customerProfile }), c.updateProfile);
r.post('/profile/image', ...uploadImage('image'), requireFiles, c.uploadProfileImage);
r.get('/addresses', c.listAddresses);
r.post('/addresses', validate({ body: a.addressBody }), c.addAddress);
r.patch('/addresses/:id', validate({ params: idParam, body: a.addressBody.partial() }), c.updateAddress);
r.delete('/addresses/:id', validate({ params: idParam }), c.deleteAddress);
export default r;
