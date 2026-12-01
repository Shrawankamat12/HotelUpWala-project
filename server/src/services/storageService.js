import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import cloudinary from '../config/cloudinary.js';
import env from '../config/env.js';
import ApiError from '../utils/ApiError.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const UPLOAD_ROOT = path.resolve(__dirname, '../../uploads');
const extFor = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' };

/**
 * Stores a validated upload. visibility: 'public' (hotel/room/profile images) or 'private' (KYC documents).
 * Cloudinary is used when configured; otherwise (non-production only) files go to ./uploads - private files are
 * stored outside the statically served folder and are only ever streamed through an authorised admin endpoint.
 */
export async function saveFile({ buffer, mimetype, originalName, folder, visibility = 'public' }) {
  if (env.cloudinaryConfigured) {
    const result = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream({
        folder: `hotelupwala/${folder}`, resource_type: mimetype === 'application/pdf' ? 'raw' : 'image',
        type: visibility === 'private' ? 'authenticated' : 'upload', use_filename: false, unique_filename: true,
      }, (err, res) => (err ? reject(err) : resolve(res)));
      stream.end(buffer);
    });
    return { storage: 'cloudinary', url: result.secure_url, publicId: result.public_id, resourceType: result.resource_type };
  }
  if (env.isProd) throw ApiError.unavailable('File storage is not configured', 'STORAGE_NOT_CONFIGURED');
  const name = `${crypto.randomBytes(16).toString('hex')}.${extFor[mimetype] || 'bin'}`;
  const dir = path.join(UPLOAD_ROOT, visibility, folder);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, name), buffer, { mode: 0o640 });
  const rel = `${visibility}/${folder}/${name}`;
  return { storage: 'local', url: visibility === 'public' ? `/uploads/${rel}` : undefined, publicId: rel };
}

export async function deleteFile({ storage, publicId, resourceType }) {
  if (!publicId) return;
  try {
    if (storage === 'cloudinary' && env.cloudinaryConfigured) {
      await cloudinary.uploader.destroy(publicId, { resource_type: resourceType || 'image', type: 'authenticated', invalidate: true }).catch(() => {});
      await cloudinary.uploader.destroy(publicId, { resource_type: resourceType || 'image' }).catch(() => {});
    } else if (storage === 'local') {
      const full = path.resolve(UPLOAD_ROOT, publicId);
      if (full.startsWith(UPLOAD_ROOT + path.sep)) await fs.rm(full, { force: true });
    }
  } catch { /* best effort */ }
}

/** Short-lived access to a private document. Cloudinary => signed URL (5 min); local => absolute path for streaming. */
export function privateAccess({ storage, publicId, mimeType }) {
  if (storage === 'cloudinary') {
    const isPdf = mimeType === 'application/pdf';
    const url = cloudinary.url(publicId, { resource_type: isPdf ? 'raw' : 'image', type: 'authenticated', sign_url: true, secure: true, expires_at: Math.floor(Date.now() / 1000) + 300 });
    return { kind: 'url', url, expiresInSeconds: 300 };
  }
  const full = path.resolve(UPLOAD_ROOT, publicId);
  if (!full.startsWith(UPLOAD_ROOT + path.sep)) throw ApiError.notFound('File not found');
  return { kind: 'file', path: full };
}
