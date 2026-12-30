import { useEffect } from 'react';
import { Copy, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { formatDateTime, inr } from '../../../../utils/format.js';
import { displayValue, labelize } from '../../utils/adminUtils.js';
import StatusPill from './StatusPill.jsx';

const HIDDEN = new Set(['_id', 'id', '__v', 'password', 'passwordHash', 'tokenVersion', 'refreshTokens']);
const MONEY = /(amount|price|revenue|commission|balance|delta|fee|total|subtotal|taxes|discount)$/i;
const IMAGE = /^https?:\/\/\S+\.(jpe?g|png|webp|gif)(\?\S*)?$/i;

const isEmpty = (v) => v === null || v === undefined || v === '' || (typeof v === 'object' && !Object.keys(v).length);
const isObject = (v) => v && typeof v === 'object' && !Array.isArray(v);
const visible = (source) => Object.entries(source || {}).filter(([key, v]) => !HIDDEN.has(key) && !isEmpty(v));
const nameOf = (r) => r.bookingNumber || r.businessName || r.hotelName || r.name || r.code || r.title || r.payoutNumber || r.accountHolderName;

function Value({ field, value }) {
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (/status$/i.test(field) && typeof value === 'string') return <StatusPill value={value} />;
  if (typeof value === 'number' && MONEY.test(field)) return inr(value);
  if (typeof value === 'string' && IMAGE.test(value)) return <a href={value} target="_blank" rel="noopener noreferrer"><img src={value} alt={labelize(field)} className="w-24 h-20 object-cover rounded-lg" /></a>;
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value)) return formatDateTime(value);
  return displayValue(value);
}

function Fields({ entries }) {
  return (
    <dl className="m-0 grid grid-cols-2 gap-x-5 gap-y-3 max-[560px]:grid-cols-1">
      {entries.map(([key, value]) => (
        <div key={key} className="min-w-0">
          <dt className="text-xs text-admin-muted">{labelize(key)}</dt>
          <dd className="m-0 mt-0.5 font-medium break-words"><Value field={key} value={value} /></dd>
        </div>
      ))}
    </dl>
  );
}

function Section({ title, value, depth = 0 }) {
  let body;
  if (Array.isArray(value)) {
    const objects = value.some(isObject);
    body = (
      <div className={objects ? 'flex flex-col gap-2' : 'flex flex-wrap gap-2'}>
        {value.map((item, i) => (isObject(item)
          ? <div key={item._id || i} className="rounded-lg bg-admin-surface p-3"><Fields entries={visible(item).filter(([, v]) => typeof v !== 'object')} /></div>
          : <span key={i} className={IMAGE.test(item) ? '' : 'px-2.5 py-1 rounded-full bg-admin-surface'}><Value field={title} value={item} /></span>))}
      </div>
    );
  } else {
    const entries = visible(value);
    const nested = entries.filter(([, v]) => typeof v === 'object');
    body = (
      <>
        <Fields entries={entries.filter(([, v]) => typeof v !== 'object')} />
        {depth < 2 && nested.map(([key, v]) => <Section key={key} title={key} value={v} depth={depth + 1} />)}
      </>
    );
  }
  return (
    <section className={depth ? 'mt-4' : 'rounded-xl border border-solid border-admin-border-muted bg-admin-white p-4'}>
      <h3 className="m-0 mb-3 text-sm">{labelize(title)}{Array.isArray(value) ? ` (${value.length})` : ''}</h3>
      {body}
    </section>
  );
}

/** Read-only details window built from the record it is given. */
export default function DetailsDrawer({ record, title, onClose }) {
  useEffect(() => {
    if (!record) return undefined;
    const onKey = (event) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [record, onClose]);

  if (!record) return null;
  const entries = visible(record);
  const statuses = entries.filter(([k, v]) => /status$/i.test(k) && typeof v === 'string');
  const amounts = entries.filter(([k, v]) => typeof v === 'number' && MONEY.test(k)).slice(0, 4);
  const top = new Set([...statuses, ...amounts].map(([k]) => k));
  const plain = entries.filter(([k, v]) => !top.has(k) && typeof v !== 'object');
  const groups = entries.filter(([, v]) => typeof v === 'object');
  const id = record._id || record.id;

  return (
    <div className="fixed inset-0 z-[190] grid place-items-center p-4 bg-[rgb(16_24_40_/_48%)]" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="w-[min(780px,100%)] max-h-[90vh] flex flex-col overflow-hidden rounded-2xl bg-admin-surface shadow-xl" role="dialog" aria-modal="true" aria-label={`${title} details`}>
        <header className="flex items-start justify-between gap-4 px-5 py-4 bg-admin-ink text-admin-white">
          <div className="min-w-0">
            <small className="opacity-75">{title}</small>
            <h2 className="m-0 text-xl break-words">{displayValue(nameOf(record) || 'Details')}</h2>
            <div className="mt-2 flex flex-wrap gap-2">
              {statuses.map(([k, v]) => <span key={k} className="flex items-center gap-1.5 text-xs">{labelize(k)} <StatusPill value={v} /></span>)}
            </div>
          </div>
          <button type="button" autoFocus onClick={onClose} aria-label="Close details" className="shrink-0 w-9 h-9 grid place-items-center rounded-lg border-0 bg-admin-white-8 text-admin-white cursor-pointer"><X size={18} /></button>
        </header>
        <div className="overflow-y-auto p-4 flex flex-col gap-3">
          {amounts.length > 0 && (
            <div className="grid grid-cols-4 gap-3 max-[560px]:grid-cols-2">
              {amounts.map(([k, v]) => <div key={k} className="rounded-xl bg-admin-white p-3"><small className="text-admin-muted">{labelize(k)}</small><strong className="block text-lg">{inr(v)}</strong></div>)}
            </div>
          )}
          {plain.length > 0 && <Section title="Overview" value={Object.fromEntries(plain)} />}
          {groups.map(([key, value]) => <Section key={key} title={key} value={value} />)}
        </div>
        {id && (
          <footer className="flex items-center gap-2 px-5 py-3 bg-admin-white text-xs text-admin-muted">
            <span className="truncate">ID: {String(id)}</span>
            <button type="button" className="flex items-center gap-1 border-0 bg-transparent cursor-pointer" onClick={() => navigator.clipboard?.writeText(String(id)).then(() => toast.success('ID copied'))}><Copy size={13} /> Copy</button>
          </footer>
        )}
      </div>
    </div>
  );
}