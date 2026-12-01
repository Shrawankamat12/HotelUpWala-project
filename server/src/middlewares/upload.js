import multer from 'multer';
import ApiError from '../utils/ApiError.js';

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const DOC_TYPES = [...IMAGE_TYPES, 'application/pdf'];

// Magic-number sniffing: never trust the client-supplied Content-Type or file extension.
const sniff = (b) => {
  if (b.length < 12) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP') return 'image/webp';
  if (b.subarray(0, 5).toString('latin1') === '%PDF-') return 'application/pdf';
  return null;
};

const build = (allowed, maxSizeMb, maxFiles) => multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maxSizeMb * 1024 * 1024, files: maxFiles, fields: 30, fieldSize: 100 * 1024 },
  fileFilter: (_req, file, cb) => (allowed.includes(file.mimetype) ? cb(null, true) : cb(ApiError.badRequest(`Unsupported file type "${file.mimetype}"`, 'UNSUPPORTED_FILE_TYPE'))),
});

/** After multer: verify the real content type of every buffer matches an allowed type and the declared one. */
const verifyContent = (allowed) => (req, _res, next) => {
  const files = req.file ? [req.file] : (Array.isArray(req.files) ? req.files : Object.values(req.files || {}).flat());
  for (const f of files) {
    const real = sniff(f.buffer);
    if (!real || !allowed.includes(real) || real !== f.mimetype) return next(ApiError.badRequest(`File "${f.originalname}" content does not match its declared type`, 'INVALID_FILE_CONTENT'));
  }
  next();
};

export const uploadImages = (field = 'images', max = 10) => [build(IMAGE_TYPES, 5, max).array(field, max), verifyContent(IMAGE_TYPES)];
export const uploadImage = (field = 'image') => [build(IMAGE_TYPES, 5, 1).single(field), verifyContent(IMAGE_TYPES)];
export const uploadDocument = (field = 'document') => [build(DOC_TYPES, 8, 1).single(field), verifyContent(DOC_TYPES)];
export const requireFiles = (req, _res, next) => ((req.file || req.files?.length) ? next() : next(ApiError.badRequest('No file uploaded', 'NO_FILE')));
