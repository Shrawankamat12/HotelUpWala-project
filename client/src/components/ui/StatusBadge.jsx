import { APPROVAL_STATUS_META, BOOKING_STATUS_META } from '../../utils/constants.js';

export default function StatusBadge({ status, type = 'auto' }) {
  if (!status) return null;
  const map =
    type === 'booking'
      ? BOOKING_STATUS_META
      : type === 'approval'
        ? APPROVAL_STATUS_META
        : { ...APPROVAL_STATUS_META, ...BOOKING_STATUS_META };
  const meta = map[status] || {
    label: String(status).replace(/_/g, ' '),
    cls: 'bg-slate-100 text-slate-700',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize ${meta.cls}`}
    >
      {meta.label}
    </span>
  );
}
