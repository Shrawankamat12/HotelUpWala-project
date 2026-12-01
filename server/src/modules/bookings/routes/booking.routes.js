import { Router } from 'express';
import { validate } from '../../../middlewares/validate.js';
import { authenticate, authorize } from '../../../middlewares/auth.js';
import * as c from '../controllers/booking.controller.js';
import * as v from '../validators/booking.validator.js';
import { idParam } from '../../../validators/common.js';

const r = Router();
// Razorpay -> us. Authenticated by signature, not by session. Must stay BEFORE the auth guard.
r.post('/payments/webhook', c.webhook);
const guard = [authenticate, authorize('customer')]; // applied per route so unknown URLs still 404 instead of 401
r.post('/bookings/quote', ...guard, validate({ body: v.quoteBody }), c.quote);
r.post('/coupons/validate', ...guard, validate({ body: v.couponValidateBody }), c.validateCoupon);
r.post('/bookings', ...guard, validate({ body: v.createBookingBody }), c.create);
r.get('/bookings', ...guard, validate({ query: v.listBookingsQuery }), c.list);
r.get('/bookings/:id', ...guard, validate({ params: idParam }), c.detail);
r.get('/bookings/:id/cancellation-preview', ...guard, validate({ params: idParam }), c.cancellationPreview);
r.post('/bookings/:id/cancel', ...guard, validate({ params: idParam, body: v.cancelBody }), c.cancel);
r.post('/bookings/:id/cancellation-request', ...guard, validate({ params: idParam, body: v.cancelRequestBody }), c.requestCancel);
r.get('/bookings/:id/invoice', ...guard, validate({ params: idParam }), c.invoice);
r.post('/payments/orders', ...guard, validate({ body: v.orderBody }), c.createOrder);
r.post('/payments/verify', ...guard, validate({ body: v.verifyBody }), c.verify);
r.post('/payments/failure', ...guard, validate({ body: v.failureBody }), c.reportFailure);
r.post('/payments/mock-checkout', ...guard, validate({ body: v.mockCheckoutBody }), c.mockCheckout);
export default r;
