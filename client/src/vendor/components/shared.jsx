import { AlertCircle, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

export function rowsFrom(result) {
  if (Array.isArray(result)) return result;
  for (const value of [result?.data, result?.items, result?.results, result?.rows]) {
    if (Array.isArray(value)) return value;
  }
  return [];
}

export function oneFrom(result) {
  return result?.data && !Array.isArray(result.data) ? result.data : result;
}

export function useRemote(loader, dependencies = []) {
  const [state, setState] = useState({ loading: true, error: '', data: null });
  const load = useCallback(async () => {
    setState((current) => ({ ...current, loading: true, error: '' }));
    try {
      const data = await loader();
      setState({ loading: false, error: '', data });
    } catch (error) {
      setState({ loading: false, error: error?.response?.data?.error?.message || error?.message || 'Unable to load this information.', data: null });
    }
  // The caller supplies stable scalar dependencies for each request.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, dependencies);
  useEffect(() => { load(); }, [load]);
  return { ...state, reload: load, setData: (data) => setState({ loading: false, error: '', data }) };
}

export function PageHeader({ eyebrow = 'Partner workspace', title, description, actions, back }) {
  return (
    <div className="vendor-page-head">
      <div>
        {back && <div style={{ marginBottom: 8 }}>{back}</div>}
        <span className="vendor-eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {actions && <div className="vendor-actions">{actions}</div>}
    </div>
  );
}

export function Card({ title, action, children, className = '', style }) {
  return (
    <section className={`v-card ${className}`} style={style}>
      {(title || action) && <div className="v-card-head"><h2>{title}</h2>{action}</div>}
      {children}
    </section>
  );
}

export function CardBody({ children, className = '' }) {
  return <div className={`v-card-body ${className}`}>{children}</div>;
}

export function Loading({ message = 'Loading your workspace…' }) {
  return <div className="v-card v-loading"><div className="v-spinner" />{message}</div>;
}

export function ErrorBox({ message, onRetry }) {
  return (
    <div className="v-card v-error" role="alert">
      <span className="v-empty-icon"><AlertCircle size={20} /></span>
      <div><h3>We couldn’t load this</h3><p>{message || 'Please try again in a moment.'}</p>
        {onRetry && <button className="v-btn secondary small" onClick={onRetry}><RefreshCw size={13} /> Try again</button>}
      </div>
    </div>
  );
}

export function Empty({ icon: Icon, title, description, action }) {
  return (
    <div className="v-empty">
      {Icon && <span className="v-empty-icon"><Icon size={21} /></span>}
      <h3>{title}</h3><p>{description}</p>{action}
    </div>
  );
}

export function Field({ label, value, onChange, type = 'text', placeholder, required, min, max, step, options, rows, hint, className = '', ...props }) {
  return (
    <label className={`v-field ${className}`}>
      {label}{required && <span aria-hidden="true"> *</span>}
      {hint && <small>{hint}</small>}
      {options ? (
        <select value={value ?? ''} onChange={(event) => onChange?.(event.target.value)} required={required} {...props}>
          <option value="">Select…</option>
          {options.map((option) => typeof option === 'string'
            ? <option value={option} key={option}>{option.replace(/_/g, ' ')}</option>
            : <option value={option.value} key={option.value}>{option.label}</option>)}
        </select>
      ) : rows ? (
        <textarea value={value ?? ''} onChange={(event) => onChange?.(event.target.value)} placeholder={placeholder} required={required} rows={rows} {...props} />
      ) : (
        <input type={type} value={value ?? ''} onChange={(event) => onChange?.(event.target.value)} placeholder={placeholder} required={required} min={min} max={max} step={step} {...props} />
      )}
    </label>
  );
}

export function Status({ value }) {
  const status = String(value || 'unknown').toLowerCase().replace(/\s+/g, '_');
  return <span className={`v-pill ${status}`}>{String(value || 'Not available').replace(/_/g, ' ')}</span>;
}

export function Table({ columns, rows, empty, rowKey = (row) => row.id || row._id }) {
  if (!rows.length) return <Empty {...empty} />;
  return (
    <div className="v-table-wrap">
      <table className="v-table">
        <thead><tr>{columns.map((column) => <th key={column.key}>{column.label}</th>)}</tr></thead>
        <tbody>{rows.map((row, index) => <tr key={rowKey(row) || index}>{columns.map((column) => <td key={column.key}>{column.render ? column.render(row) : (row[column.key] ?? '—')}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

export function displayDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function money(value) {
  if (value === undefined || value === null || value === '') return '—';
  const amount = Number(value);
  return Number.isFinite(amount) ? `₹${amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}` : '—';
}

export function recordId(row) {
  return row?.id || row?._id || '';
}

export function getLabel(value) {
  if (value === undefined || value === null || value === '') return '—';
  if (typeof value === 'object') return value.name || value.hotelName || value.businessName || value.title || value.id || '—';
  return String(value);
}
