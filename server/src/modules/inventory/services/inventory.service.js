import { Room, RoomInventory } from '../../../models/index.js';
import ApiError from '../../../utils/ApiError.js';
import { addDays, eachDay, todayIST } from '../../../utils/dates.js';
import { getSettings } from '../../../services/settingsService.js';

/**
 * Date-wise inventory engine.
 * Invariant per document: availableRooms = totalRooms - blockedRooms - reservedRooms - bookedRooms (all >= 0).
 * Every mutation is a single conditional atomic update; multi-night operations run in one transaction when the
 * deployment supports it, otherwise they are rolled back by compensation.
 */

/** Create missing inventory rows for [from, to] inclusive. Existing rows are never touched. */
export async function ensureInventory(room, { from, to } = {}) {
  const settings = await getSettings();
  const start = from ? new Date(from) : todayIST();
  const end = to ? new Date(to) : addDays(todayIST(), settings.inventoryHorizonDays);
  const ops = eachDay(start, end).map((date) => ({
    updateOne: {
      filter: { roomId: room._id, date },
      update: { $setOnInsert: {
        hotelId: room.hotelId, vendorId: room.vendorId, roomId: room._id, date,
        totalRooms: room.totalRooms, availableRooms: room.totalRooms, blockedRooms: 0, reservedRooms: 0, bookedRooms: 0,
        price: room.basePrice, extraGuestPrice: room.extraGuestPrice || 0, minNights: 1, status: 'open',
      } },
      upsert: true,
    },
  }));
  if (!ops.length) return 0;
  const res = await RoomInventory.bulkWrite(ops, { ordered: false });
  return res.upsertedCount;
}

export async function getCalendar(roomId, from, to) {
  return RoomInventory.find({ roomId, date: { $gte: new Date(from), $lte: new Date(to) } }).sort({ date: 1 }).lean();
}

/** Read-only availability probe for a stay. Missing rows count as unavailable. */
export async function checkAvailability(roomId, nights, qty, { session } = {}) {
  const rows = await RoomInventory.find({ roomId, date: { $in: nights } }, null, { session }).lean();
  const byDate = new Map(rows.map((r) => [r.date.getTime(), r]));
  const soldOut = []; const nightly = [];
  let minAvailable = Infinity;
  for (const n of nights) {
    const r = byDate.get(n.getTime());
    if (!r || r.status !== 'open' || r.availableRooms < qty) soldOut.push(n);
    else nightly.push(r);
    minAvailable = Math.min(minAvailable, r && r.status === 'open' ? r.availableRooms : 0);
  }
  return { available: soldOut.length === 0, soldOutDates: soldOut, rows, minAvailable: Number.isFinite(minAvailable) ? minAvailable : 0 };
}

async function applyPerNight(roomId, nights, filterExtra, update, { session, undo }) {
  const applied = [];
  for (const date of nights) {
    const res = await RoomInventory.updateOne({ roomId, date, ...filterExtra }, update, { session });
    if (res.modifiedCount !== 1) {
      if (!session && applied.length) { // standalone server: compensate
        for (const d of applied) await RoomInventory.updateOne({ roomId, date: d }, undo);
      }
      return { ok: false, failedDate: date };
    }
    applied.push(date);
  }
  return { ok: true };
}

/** available -> reserved (temporary hold). Fails atomically if any night lacks capacity. */
export async function holdInventory(roomId, nights, qty, { session } = {}) {
  const r = await applyPerNight(roomId, nights, { status: 'open', availableRooms: { $gte: qty } },
    { $inc: { availableRooms: -qty, reservedRooms: qty } }, { session, undo: { $inc: { availableRooms: qty, reservedRooms: -qty } } });
  if (!r.ok) throw ApiError.conflict('Selected rooms are no longer available for all the chosen dates', 'ROOM_UNAVAILABLE', { date: r.failedDate });
}
/** reserved -> available (hold expired / payment failed / checkout abandoned). */
export async function releaseHold(roomId, nights, qty, { session } = {}) {
  const r = await applyPerNight(roomId, nights, { reservedRooms: { $gte: qty } },
    { $inc: { availableRooms: qty, reservedRooms: -qty } }, { session, undo: { $inc: { availableRooms: -qty, reservedRooms: qty } } });
  if (!r.ok) throw new Error(`Inventory release failed for ${r.failedDate?.toISOString()} (hold missing)`);
}
/** reserved -> booked (payment verified). */
export async function commitHold(roomId, nights, qty, { session } = {}) {
  const r = await applyPerNight(roomId, nights, { reservedRooms: { $gte: qty } },
    { $inc: { reservedRooms: -qty, bookedRooms: qty } }, { session, undo: { $inc: { reservedRooms: qty, bookedRooms: -qty } } });
  if (!r.ok) throw new Error(`Inventory commit failed for ${r.failedDate?.toISOString()} (hold missing)`);
}
/** booked -> available (cancelled confirmed booking). */
export async function releaseBooked(roomId, nights, qty, { session } = {}) {
  const r = await applyPerNight(roomId, nights, { bookedRooms: { $gte: qty } },
    { $inc: { bookedRooms: -qty, availableRooms: qty } }, { session, undo: { $inc: { bookedRooms: qty, availableRooms: -qty } } });
  if (!r.ok) throw new Error(`Inventory release (booked) failed for ${r.failedDate?.toISOString()}`);
}

/**
 * Vendor calendar edit for a set of dates. All validation lives in the update filter so it cannot race with bookings:
 * total/blocked can never drop below what is already reserved + booked.
 * patch: { totalRooms?, blockedRooms?, price?, extraGuestPrice?, minNights?, status? }
 * Returns { updated: n, rejected: [ISODate...] }.
 */
export async function updateDates(room, dates, patch) {
  const T = patch.totalRooms !== undefined ? patch.totalRooms : '$totalRooms';
  const B = patch.blockedRooms !== undefined ? patch.blockedRooms : '$blockedRooms';
  const avail = { $subtract: [{ $subtract: [T, B] }, { $add: ['$reservedRooms', '$bookedRooms'] }] };
  const set = { availableRooms: avail };
  if (patch.totalRooms !== undefined) set.totalRooms = patch.totalRooms;
  if (patch.blockedRooms !== undefined) set.blockedRooms = patch.blockedRooms;
  for (const k of ['price', 'extraGuestPrice', 'minNights', 'status']) if (patch[k] !== undefined) set[k] = patch[k];
  if (patch.blockedRooms !== undefined && patch.totalRooms === undefined) {
    // blocked cannot exceed total either
    set.availableRooms = avail;
  }
  const ops = dates.map((date) => ({
    updateOne: {
      filter: { roomId: room._id, date, $expr: { $and: [{ $gte: [avail, 0] }, { $gte: [T, B] }] } },
      update: [{ $set: set }],
    },
  }));
  const res = await RoomInventory.bulkWrite(ops, { ordered: false });
  const matched = res.matchedCount;
  let rejected = [];
  if (matched < dates.length) {
    const present = await RoomInventory.find({ roomId: room._id, date: { $in: dates } }, { date: 1 }).lean();
    const presentSet = new Set(present.map((p) => p.date.getTime()));
    rejected = dates.filter((d) => !presentSet.has(d.getTime())).map((d) => ({ date: d, reason: 'NO_INVENTORY_ROW' }));
    const guardFailed = present.length - matched;
    if (guardFailed > 0) rejected.push({ reason: 'WOULD_DROP_BELOW_BOOKED_OR_RESERVED', count: guardFailed });
  }
  return { updated: matched, rejected };
}

/** Keep every room's calendar filled up to the configured horizon (called by a daily job and when a room is created). */
export async function extendAllInventory() {
  const settings = await getSettings();
  const to = addDays(todayIST(), settings.inventoryHorizonDays);
  let created = 0;
  for await (const room of Room.find({ active: true, deletedAt: null }).cursor()) {
    const last = await RoomInventory.findOne({ roomId: room._id }).sort({ date: -1 }).lean();
    const from = last ? addDays(last.date, 1) : todayIST();
    if (from <= to) created += await ensureInventory(room, { from, to });
  }
  return created;
}
