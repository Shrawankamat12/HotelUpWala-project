import { z } from 'zod';
import * as c from '../../../validators/common.js';
import { normalizeRoomGuestParty, roomGuestPartyIssues } from '../../../utils/roomGuests.js';

const weekdays = z.array(z.number().int().min(0).max(6)).min(1).max(7); // 0 = Sunday
const range = { from: c.dateOnly, to: c.dateOnly, weekdays: weekdays.optional() };
const checkRange = (b) => b.to >= b.from;
const msg = { message: '"to" must be on or after "from"', path: ['to'] };

export const calendarQuery = z.object({ from: c.dateOnly, to: c.dateOnly }).strict().refine(checkRange, msg);
export const bulkUpdate = z.object({
  ...range, totalRooms: z.number().int().min(0).max(500).optional(), price: z.number().min(0).max(1000000).optional(),
  extraGuestPrice: z.number().min(0).max(100000).optional(), minNights: z.number().int().min(1).max(30).optional(), status: z.enum(['open', 'closed']).optional(),
}).strict().refine(checkRange, msg).refine((b) => ['totalRooms', 'price', 'extraGuestPrice', 'minNights', 'status'].some((k) => b[k] !== undefined), { message: 'Nothing to update', path: [] });
export const blockBody = z.object({ ...range, rooms: z.number().int().min(1).max(500).optional() }).strict().refine(checkRange, msg);
export const unblockBody = z.object({ ...range }).strict().refine(checkRange, msg);
export const summaryQuery = z.object({ date: c.dateOnly }).strict();
const roomGuestSchema = z.object({
  adults: z.number().int().min(1).max(3),
  children: z.number().int().min(0).max(2),
}).strict();
const roomGuestsQuery = z.string().transform((value, ctx) => {
  try {
    return JSON.parse(value);
  } catch {
    ctx.addIssue({ code: 'custom', message: 'Room-wise guests must be valid JSON' });
    return z.NEVER;
  }
}).pipe(z.array(roomGuestSchema).max(2)).optional();
export const availabilityQuery = z.object({
  checkIn: c.dateOnly,
  checkOut: c.dateOnly,
  rooms: z.coerce.number().int().min(1).max(2).optional(),
  adults: z.coerce.number().int().min(1).max(6).optional(),
  children: z.coerce.number().int().min(0).max(4).optional(),
  roomGuests: roomGuestsQuery,
}).strict().superRefine((party, ctx) => {
  roomGuestPartyIssues(party).forEach((issue) => ctx.addIssue({ code: 'custom', ...issue }));
}).transform(normalizeRoomGuestParty);
export const monthQuery = z.object({ month: z.string().regex(/^\d{4}-\d{2}$/, 'Use YYYY-MM') }).strict();
export const roomIdParam = z.object({ roomId: c.objectId });
export const hotelRoomParams = z.object({ idOrSlug: z.string().trim().min(2).max(160), roomId: c.objectId });
