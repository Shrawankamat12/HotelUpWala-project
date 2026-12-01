// Strips MongoDB operator keys ("$where", "$ne"...) and dotted keys from request bodies and params.
// Query strings are only ever read through Zod schemas (unknown keys dropped); controllers build filters from
// validated primitives only.
const clean = (obj, depth = 0) => {
  if (depth > 12 || obj === null || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) { obj.forEach((v) => clean(v, depth + 1)); return obj; }
  for (const k of Object.keys(obj)) {
    if (k.startsWith('$') || k.includes('.')) delete obj[k];
    else clean(obj[k], depth + 1);
  }
  return obj;
};
export const sanitizeInput = (req, _res, next) => { clean(req.body); clean(req.params); next(); };
export { clean as sanitizeObject };
