import { CANCELLATION_PRESETS } from '../constants/index.js';
/** Normalises a policy payload: presets get their canonical rules; custom rules are sorted by notice period (longest first). */
export function normalizePolicy(p) {
  if (!p) return undefined;
  const rules = p.type === 'custom' ? [...p.rules].sort((a, b) => b.hoursBeforeCheckIn - a.hoursBeforeCheckIn) : CANCELLATION_PRESETS[p.type];
  return { type: p.type, rules, description: p.description };
}
