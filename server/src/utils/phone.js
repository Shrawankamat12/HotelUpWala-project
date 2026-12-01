// Indian mobile numbers are stored as the bare 10 digits (6-9 prefix).
export function normalizeMobile(input) {
  if (input === undefined || input === null) return undefined;
  let s = String(input).replace(/[\s\-()]/g, '');
  if (s.startsWith('+91')) s = s.slice(3); else if (s.startsWith('91') && s.length === 12) s = s.slice(2); else if (s.startsWith('0') && s.length === 11) s = s.slice(1);
  return /^[6-9]\d{9}$/.test(s) ? s : null;
}
