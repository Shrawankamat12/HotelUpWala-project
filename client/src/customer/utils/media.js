import { SOCKET_URL } from '../../utils/constants.js';
import { resolveMediaUrl } from '../../utils/format.js';

const knownPlaceholderHosts = [
  'picsum.photos',
  'unsplash.com',
  'pexels.com',
  'placehold.co',
  'placeholder.com',
  'loremflickr.com',
  'dummyimage.com',
  'placekitten.com',
  'placebear.com',
  'fakeimg.pl',
];
const trustedCloudinaryHost = 'res.cloudinary.com';

export function customerImageUrl(source) {
  const raw = typeof source === 'string' ? source.trim() : (source?.url || source?.src)?.trim();
  if (!raw || raw.startsWith('//') || /^data:/i.test(raw)) return '';

  const normalized = resolveMediaUrl(raw.startsWith('uploads/') ? `/${raw}` : raw);
  if (!normalized || raw.startsWith('//')) return '';

  if (/^https?:\/\//i.test(normalized)) {
    try {
      const url = new URL(normalized);
      const host = url.hostname.toLowerCase();
      if (knownPlaceholderHosts.some((domain) => host === domain || host.endsWith(`.${domain}`))) return '';
      if (host === trustedCloudinaryHost) {
        return url.protocol === 'https:' && /\/image\/upload\//.test(url.pathname) ? normalized : '';
      }

      const appOrigin = typeof window !== 'undefined' ? window.location.origin : '';
      const apiOrigin = new URL(SOCKET_URL, appOrigin || url.origin).origin;
      if (url.origin !== apiOrigin && url.origin !== appOrigin) return '';
    } catch {
      return '';
    }
  } else if (/^[a-z][a-z\d+.-]*:/i.test(normalized)) {
    return '';
  }

  return normalized;
}
