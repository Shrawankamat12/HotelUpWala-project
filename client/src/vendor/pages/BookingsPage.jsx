import { useState } from "react";
import { CalendarDays, Eye } from "lucide-react";
import { Link } from "react-router-dom";
import { vendorService } from "../../services/vendorService.js";
import { Card, ErrorBox, Loading, PageHeader, Status, Table, displayDate, money, recordId, rowsFrom, useRemote } from "../components/shared.jsx";
import { pageSize, statuses } from "../utils/booking.js";

export default function BookingsPage() {
  const [filters, setFilters] = useState({ status: '', q: '', from: '', to: '' });
  const [page, setPage] = useState(1);
  const params = { page, limit: pageSize, ...(filters.status ? { status: filters.status } : {}), ...(filters.q ? { q: filters.q } : {}), ...(filters.from ? { from: filters.from } : {}), ...(filters.to ? { to: filters.to } : {}) };
  const state = useRemote(() => vendorService.listBookings(params), [page, filters.status, filters.q, filters.from, filters.to]);
  const rows = rowsFrom(state.data);
  const meta = state.data?.meta || {};
  const columns = [
    { key: 'bookingNumber', label: 'Booking', render: (row) => <Link className="v-link" to={`/vendor/bookings/${recordId(row)}`}>{row.bookingNumber || recordId(row)}<span className="v-table-sub">{row.guest?.primary?.name || (row.guest?.masked ? 'Masked until paid' : 'Guest')}</span></Link> },
    { key: 'hotel', label: 'Property / room', render: (row) => <><b className="v-table-primary">{row.hotelName || row.hotel?.hotelName || '—'}</b><span className="v-table-sub">{row.roomName || row.room?.roomName || 'Room details'}</span></> },
    { key: 'stay', label: 'Stay', render: (row) => <>{displayDate(row.checkIn)}<span className="v-table-sub">to {displayDate(row.checkOut)}</span></> },
    { key: 'bookingStatus', label: 'Status', render: (row) => <Status value={row.bookingStatus} /> },
    { key: 'total', label: 'Booking value', render: (row) => money(row.pricing?.totalAmount ?? row.totalAmount ?? 0) },
    { key: 'actions', label: '', render: (row) => <Link className="v-btn secondary small" to={`/vendor/bookings/${recordId(row)}`}><Eye size={14} /> Details</Link> },
  ];

  const set = (key) => (value) => { setFilters((current) => ({ ...current, [key]: value })); setPage(1); };
  return <>
    <PageHeader title="Bookings" description="Keep up with guest stays, arrivals and reservations that need a response." />
    {state.loading ? <Loading message="Loading bookings…" /> : state.error ? <ErrorBox message={state.error} onRetry={state.reload} /> :
      <Card><div className="v-filterbar">
        <input className="v-search" value={filters.q} onChange={(event) => set('q')(event.target.value)} placeholder="Search booking or guest…" aria-label="Search bookings" />
        <select value={filters.status} onChange={(event) => set('status')(event.target.value)} aria-label="Filter by status"><option value="">All statuses</option>{statuses.map((status) => <option value={status} key={status}>{status.replace(/_/g, ' ')}</option>)}</select>
        <label style={{ color: '#8190a0', fontSize: 10 }}>From <input type="date" value={filters.from} onChange={(event) => set('from')(event.target.value)} /></label>
        <label style={{ color: '#8190a0', fontSize: 10 }}>To <input type="date" value={filters.to} onChange={(event) => set('to')(event.target.value)} /></label>
      </div>
      <Table columns={columns} rows={rows} empty={{ icon: CalendarDays, title: 'No reservations found', description: 'Bookings matching these filters will appear here.' }} />
      {(meta.totalPages > 1 || page > 1) && <div className="v-pagination"><span>{meta.total ?? rows.length} reservations · Page {meta.page || page}{meta.totalPages ? ` of ${meta.totalPages}` : ''}</span><div><button disabled={page <= 1} onClick={() => setPage((v) => v - 1)}>Previous</button><button disabled={meta.totalPages ? page >= meta.totalPages : rows.length < pageSize} onClick={() => setPage((v) => v + 1)}>Next</button></div></div>}
      </Card>}
  </>;
}
