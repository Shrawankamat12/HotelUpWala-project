import cron from 'node-cron';
import logger from '../config/logger.js';
import { expireHolds, autoCompleteStays, releaseSettlements } from '../modules/bookings/services/booking.service.js';
import { reconcilePendingPayments } from '../modules/payments/services/payment.service.js';
import { retryPendingRefunds } from '../modules/payments/services/refund.service.js';
import { extendAllInventory } from '../modules/inventory/services/inventory.service.js';

const tasks = []; const running = new Set();
/** Each job runs at most once at a time per process; every job body is idempotent so multiple instances are safe too. */
const job = (name, expr, fn) => tasks.push(cron.schedule(expr, async () => {
  if (running.has(name)) return;
  running.add(name);
  try { const r = await fn(); if (r && Object.values(r).some((v) => v)) logger.info(`[job:${name}]`, JSON.stringify(r)); }
  catch (e) { logger.error(`[job:${name}] failed`, e.message); } finally { running.delete(name); }
}));

export function startJobs() {
  job('expire-holds', '* * * * *', () => expireHolds());                       // every minute: release unpaid holds
  job('reconcile-payments', '*/5 * * * *', () => reconcilePendingPayments());  // every 5 min: catch lost webhooks
  job('retry-refunds', '*/10 * * * *', () => retryPendingRefunds());
  job('auto-complete', '15 * * * *', () => autoCompleteStays());               // hourly
  job('release-settlements', '30 * * * *', () => releaseSettlements());
  job('extend-inventory', '10 2 * * *', async () => ({ created: await extendAllInventory() })); // daily 02:10
  logger.info('Background jobs scheduled (6)');
}
export function stopJobs() { tasks.forEach((t) => t.stop()); tasks.length = 0; }
export const jobFns = { expireHolds, autoCompleteStays, releaseSettlements, reconcilePendingPayments, retryPendingRefunds, extendAllInventory };
