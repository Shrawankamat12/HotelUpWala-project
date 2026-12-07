import { Settings } from '../models/index.js';

let cache = { at: 0, doc: null };
const TTL = 15_000;

export async function getSettings({ fresh = false } = {}) {
  if (!fresh && cache.doc && Date.now() - cache.at < TTL) return cache.doc;
  let doc = await Settings.findOne({ key: 'platform' }).lean();
  if (!doc) {
    try { doc = (await Settings.create({ key: 'platform' })).toObject(); }
    catch (e) { if (e.code === 11000) doc = await Settings.findOne({ key: 'platform' }).lean(); else throw e; }
  }
  if (doc.platformFee !== 0 || doc.platformFeeTaxPercent !== 0) {
    doc = await Settings.findOneAndUpdate(
      { key: 'platform' },
      { $set: { platformFee: 0, platformFeeTaxPercent: 0 }, $inc: { version: 1 } },
      { returnDocument: 'after', runValidators: true },
    ).lean();
  }
  cache = { at: Date.now(), doc };
  return doc;
}

export async function updateSettings(patch, userId) {
  const enforcedPatch = { ...patch, platformFee: 0, platformFeeTaxPercent: 0 };
  const doc = await Settings.findOneAndUpdate(
    { key: 'platform' }, { $set: { ...enforcedPatch, updatedBy: userId }, $inc: { version: 1 } },
    { upsert: true, returnDocument: 'after', runValidators: true, setDefaultsOnInsert: true },
  ).lean();
  cache = { at: Date.now(), doc };
  return doc;
}
export const clearSettingsCache = () => { cache = { at: 0, doc: null }; };
