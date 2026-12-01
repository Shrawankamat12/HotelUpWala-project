import ApiError from './ApiError.js';

const DAY = 86400000;
export const IST_OFFSET_MIN = 330;

/** 'YYYY-MM-DD' -> Date at 00:00 UTC for that calendar date (the canonical storage form for stay dates). */
export function parseDateOnly(s) {
  if (s instanceof Date) return new Date(Date.UTC(s.getUTCFullYear(), s.getUTCMonth(), s.getUTCDate()));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(s))) throw ApiError.badRequest('Dates must be in YYYY-MM-DD format', 'INVALID_DATE');
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) throw ApiError.badRequest('Invalid calendar date', 'INVALID_DATE');
  return dt;
}
export const toISODate = (d) => new Date(d).toISOString().slice(0, 10);
export const addDays = (d, n) => new Date(new Date(d).getTime() + n * DAY);
export const nightsBetween = (ci, co) => Math.round((new Date(co) - new Date(ci)) / DAY);

/** Stay nights: check-in inclusive, check-out exclusive. */
export function eachNight(ci, co) {
  const out = [];
  for (let d = new Date(ci); d < new Date(co); d = addDays(d, 1)) out.push(new Date(d));
  return out;
}
export function eachDay(from, to) { // inclusive range
  const out = [];
  for (let d = new Date(from); d <= new Date(to); d = addDays(d, 1)) out.push(new Date(d));
  return out;
}

/** Today's calendar date in India (all hotels operate on IST). */
export function todayIST(now = new Date()) {
  const ist = new Date(now.getTime() + IST_OFFSET_MIN * 60000);
  return new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate()));
}

/** Instant (UTC Date) for a stay date + 'HH:mm' wall-clock time in IST. */
export function istInstant(dateOnly, hhmm = '00:00') {
  const [h, m] = hhmm.split(':').map(Number);
  return new Date(new Date(dateOnly).getTime() + (h * 60 + m - IST_OFFSET_MIN) * 60000);
}
export const isWeekendNight = (d) => [5, 6].includes(new Date(d).getUTCDay()); // Fri & Sat nights
