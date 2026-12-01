// Small allow-list HTML sanitiser for CMS content (about/policies). Everything not explicitly allowed is removed.
const ALLOWED = new Set(['p', 'br', 'b', 'strong', 'i', 'em', 'u', 'ul', 'ol', 'li', 'h1', 'h2', 'h3', 'h4', 'a', 'blockquote', 'hr', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'span', 'div']);
const safeHref = (v) => /^(https?:\/\/|mailto:|\/(?!\/)|#)/i.test(v.trim());
export function sanitizeHtml(input = '') {
  let s = String(input)
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|iframe|object|embed|svg|math|form|noscript)[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<(script|style|iframe|object|embed|svg|math|form|noscript)[^>]*>/gi, '');
  s = s.replace(/<\/?([a-zA-Z][a-zA-Z0-9]*)\b([^>]*)>/g, (m, tag, attrs) => {
    const t = tag.toLowerCase();
    if (!ALLOWED.has(t)) return '';
    if (m.startsWith('</')) return `</${t}>`;
    if (t === 'a') {
      const href = /\bhref\s*=\s*("([^"]*)"|'([^']*)')/i.exec(attrs);
      const val = href ? (href[2] ?? href[3]) : '';
      return val && safeHref(val) ? `<a href="${val.replace(/"/g, '&quot;')}" rel="noopener noreferrer nofollow">` : '<a>';
    }
    return `<${t}>`;
  });
  return s.replace(/<(?![a-zA-Z/])/g, '&lt;'); // stray "<" that is not a tag
}
