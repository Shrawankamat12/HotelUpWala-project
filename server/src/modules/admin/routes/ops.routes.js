import { Router } from 'express';
import { validate } from '../../../middlewares/validate.js';
import { adminGuard } from '../../../middlewares/auth.js';
import * as c from '../controllers/ops.controller.js';
import * as v from '../validators/adminOps.validator.js';
import { idParam, pageQuery } from '../../../validators/common.js';

const r = Router();
r.get('/dashboard', ...adminGuard('dashboard.view'), c.dashboard);
r.get('/customers', ...adminGuard('customers.view'), validate({ query: v.customerList }), c.customers);
r.get('/customers/:id', ...adminGuard('customers.view'), validate({ params: idParam }), c.customerDetail);
r.post('/customers/:id/block', ...adminGuard('customers.manage'), validate({ params: idParam, body: v.customerBlockBody }), c.setCustomerStatus('blocked'));
r.post('/customers/:id/unblock', ...adminGuard('customers.manage'), validate({ params: idParam }), c.setCustomerStatus('active'));

r.get('/bookings', ...adminGuard('bookings.view'), validate({ query: v.adminBookingList }), c.bookings);
r.get('/bookings/:id', ...adminGuard('bookings.view'), validate({ params: idParam }), c.bookingDetail);
r.post('/bookings/:id/cancel', ...adminGuard('bookings.manage'), validate({ params: idParam, body: v.adminCancelBody }), c.adminCancel);
r.post('/bookings/:id/cancellation-request', ...adminGuard('bookings.manage'), validate({ params: idParam, body: v.decideBody }), c.decideRequest);
r.post('/bookings/:id/refund', ...adminGuard('refunds.manage'), validate({ params: idParam, body: v.manualRefundBody }), c.manualRefund);

r.get('/payments', ...adminGuard('payments.view'), validate({ query: v.paymentList }), c.payments);
r.post('/payments/reconcile', ...adminGuard('payments.view', 'refunds.manage'), c.reconcile);
r.get('/refunds', ...adminGuard('payments.view'), validate({ query: v.refundList }), c.refunds);
r.post('/refunds/:id/retry', ...adminGuard('refunds.manage'), validate({ params: idParam }), c.retryRefund);

r.get('/payouts', ...adminGuard('payouts.manage'), validate({ query: v.payoutListQ }), c.payoutList);
r.get('/payouts/:id', ...adminGuard('payouts.manage'), validate({ params: idParam }), c.payoutDetail);
r.post('/payouts/:id/approve', ...adminGuard('payouts.manage'), validate({ params: idParam, body: v.payoutApproveBody }), c.payoutApprove);
r.post('/payouts/:id/reject', ...adminGuard('payouts.manage'), validate({ params: idParam, body: v.payoutRejectBody }), c.payoutReject);
r.post('/payouts/:id/mark-paid', ...adminGuard('payouts.manage'), validate({ params: idParam, body: v.payoutPaidBody }), c.payoutPaid);
r.post('/payouts/:id/mark-failed', ...adminGuard('payouts.manage'), validate({ params: idParam, body: v.payoutRejectBody }), c.payoutFail);
r.get('/vendors/:id/ledger', ...adminGuard('payouts.manage'), validate({ params: idParam, query: pageQuery }), c.vendorLedger);

r.get('/reports/:type', ...adminGuard('reports.view'), validate({ params: v.reportParams, query: v.reportQuery }), c.report);
export default r;
