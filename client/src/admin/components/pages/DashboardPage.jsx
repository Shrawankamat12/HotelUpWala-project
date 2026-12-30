import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, CalendarCheck, CircleDollarSign, Hotel, IndianRupee, Percent, Receipt, RefreshCw, RotateCcw, ShieldCheck, TrendingUp, Users, Wallet } from 'lucide-react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { adminService } from '../../../services/adminService.js';
import { formatDate, inr } from '../../../utils/format.js';
import { getRows } from '../utils/adminUtils.js';
import StatusPill from '../components/ui/StatusPill.jsx';
import { AdminError, AdminLoading } from '../components/ui/AdminStates.jsx';

const RANGES = { week: { label: 'Week', size: 7 }, month: { label: 'Month', size: 30 }, year: { label: 'Year', size: 12 } };
const COLORS = ['#142a43', '#fa8736', '#25835d', '#7969a9', '#ad4c4a', '#78889a'];
const PANEL = 'min-w-0 rounded-xl border border-solid border-admin-border-muted bg-admin-white p-4';

/* Report dates are UTC days, so all bucketing here is UTC too. */
function series(rows, range, offset = 0) {
  const { size } = RANGES[range];
  const yearly = range === 'year';
  const now = new Date();
  return Array.from({ length: size }, (_, i) => {
    const back = size - 1 - i + offset * size;
    const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (yearly ? back : 0), yearly ? 1 : now.getUTCDate() - back));
    const key = date.toISOString().slice(0, yearly ? 7 : 10);
    const found = rows.filter((row) => String(row.date || row._id).startsWith(key));
    const sum = (field) => found.reduce((total, row) => total + Number(row[field] || 0), 0);
    const label = date.toLocaleDateString('en-IN', { timeZone: 'UTC', month: 'short', ...(yearly ? { year: '2-digit' } : { day: 'numeric' }) });
    return { label, gross: sum('gross'), commission: sum('commission'), bookings: sum('bookings'), platformFees: sum('platformFees') };
  });
}

const TONES = {
  navy: 'bg-[#142a4314] text-[#142a43]',
  orange: 'bg-[#fa87361f] text-[#c4601a]',
  green: 'bg-[#25835d1a] text-[#25835d]',
  purple: 'bg-[#7969a91f] text-[#6351a0]',
  red: 'bg-[#ad4c4a1a] text-[#ad4c4a]',
};

function Card({ to, icon: Icon, tone = 'navy', label, value, note, noteClass = 'text-admin-muted' }) {
  return (
    <Link to={to} className="min-w-0 flex items-start gap-2.5 rounded-lg border border-solid border-admin-border-muted bg-admin-white p-3 transition-colors hover:border-admin-ink">
      <span className={`w-8 h-8 shrink-0 grid place-items-center rounded-lg ${TONES[tone]}`}><Icon size={16} /></span>
      <span className="min-w-0">
        <span className="block truncate text-xs text-admin-muted">{label}</span>
        <strong className="block truncate text-lg leading-6">{value}</strong>
        <small className={`block truncate text-[11px] ${noteClass}`} title={note}>{note}</small>
      </span>
    </Link>
  );
}

function Panel({ title, to, children, className = '' }) {
  return (
    <section className={`${PANEL} ${className}`}>
      <header className="flex items-center justify-between mb-4">
        <h2 className="m-0 text-[15px]">{title}</h2>
        {to && <Link to={to} className="font-semibold hover:underline">View all</Link>}
      </header>
      {children}
    </section>
  );
}

function Table({ head, rows, render }) {
  if (!rows) return <p className="text-admin-muted">Could not load this list.</p>;
  if (!rows.length) return <p className="text-admin-muted">Nothing here yet.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left whitespace-nowrap [&_th]:py-2 [&_th]:pr-4 [&_th]:text-admin-muted [&_th]:font-medium [&_td]:py-2.5 [&_td]:pr-4 [&_td]:border-0 [&_td]:border-t [&_td]:border-solid [&_td]:border-admin-border-muted">
        <thead><tr>{head.map((name) => <th key={name}>{name}</th>)}</tr></thead>
        <tbody>{rows.map((row, i) => <tr key={row._id || i}>{render(row).map((cell, j) => <td key={head[j]}>{cell}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

export default function AdminDashboardPage() {
  const [state, setState] = useState(null);
  const [range, setRange] = useState('month');
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const config = { signal: controller.signal };
    const from = `${new Date().getUTCFullYear() - 2}-01-01`;
    setState(null);
    Promise.allSettled([
      adminService.dashboard(config),
      adminService.getReport('revenue', { from }, config),
      adminService.listBookings({ page: 1, limit: 25 }, config),
      adminService.listPayments({ page: 1, limit: 6 }, config),
      adminService.listVendors({ page: 1, limit: 5, kycStatus: 'submitted' }, config),
      adminService.listHotels({ page: 1, limit: 5, status: 'pending' }, config),
    ]).then((results) => {
      if (controller.signal.aborted) return;
      const [data, revenue, ...lists] = results.map((r) => (r.status === 'fulfilled' ? r.value : null));
      const [bookings, payments, kyc, hotels] = lists.map((list) => list && getRows(list));
      setState({ data, revenue: revenue && (revenue.rows || getRows(revenue)), bookings, payments, kyc, hotels, failed: results.some((r) => r.status === 'rejected') });
    });
    return () => controller.abort();
  }, [refresh]);

  if (!state) return <AdminLoading message="Loading dashboard…" />;

  const { data, revenue, bookings, payments, kyc, hotels, failed } = state;
  const points = series(revenue || [], range);
  const previous = series(revenue || [], range, 1);
  const total = (list, field) => list.reduce((sum, p) => sum + p[field], 0);
  const count = (value) => (value === undefined || value === null ? '—' : Number(value).toLocaleString('en-IN'));
  const period = { week: '7 days', month: '30 days', year: '12 months' }[range];

  const periodCard = (field, format) => {
    if (!revenue) return { value: '—', note: 'Could not load' };
    const now = total(points, field);
    const before = total(previous, field);
    if (!before) return { value: format(now), note: `Last ${period}` };
    const change = ((now - before) / before) * 100;
    return { value: format(now), note: `${change >= 0 ? '+' : ''}${change.toFixed(1)}% vs previous ${period}`, noteClass: change >= 0 ? 'text-admin-success' : 'text-admin-danger' };
  };

  const status = Object.entries((bookings || []).reduce((all, b) => {
    const key = String(b.bookingStatus || 'unknown').replace(/_/g, ' ');
    return { ...all, [key]: (all[key] || 0) + 1 };
  }, {})).map(([name, value]) => ({ name, value }));

  const today = points.length ? series(revenue || [], 'week')[6] : null;
  const paid = total(points, 'bookings');
  const waiting = (data?.pendingVendors || 0) + (data?.pendingHotelApprovals || 0);

  const axes = (
    <>
      <CartesianGrid strokeDasharray="3 3" stroke="#e8edf2" vertical={false} />
      <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={16} tick={{ fontSize: 12 }} />
    </>
  );

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="m-0 text-xl">Dashboard</h1><p className="m-0 text-admin-muted">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p></div>
        <div className="flex gap-2">
          <div className="flex p-1 rounded-lg border border-solid border-admin-border-muted bg-admin-white" role="group" aria-label="Time period">
            {Object.entries(RANGES).map(([key, item]) => (
              <button key={key} type="button" aria-pressed={range === key} onClick={() => setRange(key)} className={`px-4 py-1.5 rounded-md border-0 cursor-pointer ${range === key ? 'bg-admin-ink text-admin-white' : 'bg-transparent'}`}>{item.label}</button>
            ))}
          </div>
          <button type="button" onClick={() => setRefresh((n) => n + 1)} className="flex items-center gap-2 px-3 rounded-lg border border-solid border-admin-border-muted bg-admin-white cursor-pointer"><RefreshCw size={15} /> Refresh</button>
        </div>
      </div>

      {failed && <AdminError message="Some dashboard data could not be loaded." onRetry={() => setRefresh((n) => n + 1)} />}

      <div className="grid grid-cols-6 gap-3 max-[1280px]:grid-cols-4 max-[900px]:grid-cols-3 max-[640px]:grid-cols-2">
        <Card to="/admin/reports" icon={IndianRupee} tone="green" label="Revenue" {...periodCard('gross', inr)} />
        <Card to="/admin/reports" icon={Percent} tone="orange" label="Commission" {...periodCard('commission', inr)} />
        <Card to="/admin/reports" icon={Receipt} tone="purple" label="Platform fees" {...periodCard('platformFees', inr)} />
        <Card to="/admin/bookings" icon={CalendarCheck} label="Paid bookings" {...periodCard('bookings', count)} />
        <Card to="/admin/bookings" icon={TrendingUp} tone="green" label="Avg. booking value" value={revenue && paid ? inr(Math.round(total(points, 'gross') / paid)) : '—'} note={`Last ${period}`} />
        <Card to="/admin/bookings" icon={CircleDollarSign} tone="orange" label="Today’s revenue" value={revenue ? inr(today.gross) : '—'} note={revenue ? `${today.bookings} paid bookings` : 'Could not load'} />
        <Card to="/admin/hotels" icon={Hotel} label="Active properties" value={count(data?.activeProperties)} note={`${count(data?.totalHotels)} listed`} />
        <Card to="/admin/vendors" icon={Building2} tone="purple" label="Partners" value={count(data?.totalVendors)} note={`${count(data?.approvedVendors)} approved`} />
        <Card to="/admin/customers" icon={Users} tone="green" label="Customers" value={count(data?.totalCustomers)} note="All time" />
        <Card to={data?.pendingVendors ? '/admin/vendors' : '/admin/hotels'} icon={ShieldCheck} tone="orange" label="Pending approvals" value={data ? count(waiting) : '—'} note={`${count(data?.pendingVendors)} partners, ${count(data?.pendingHotelApprovals)} properties`} />
        <Card to="/admin/payments" icon={RotateCcw} tone="red" label="Open refunds" value={count(data?.refunds?.outstandingCount)} note="Pending or failed" />
        <Card to="/admin/payouts" icon={Wallet} tone="red" label="Settlements due" value={count(data?.pendingPayouts?.count)} note={data?.pendingPayouts?.amount === undefined ? 'Awaiting payment' : inr(data.pendingPayouts.amount)} />
      </div>

      <div className="grid grid-cols-[2fr_1fr] gap-4 max-[1100px]:grid-cols-1">
        <Panel title={`Revenue and commission, last ${period}`} to="/admin/reports">
        <div className="h-[260px]"><ResponsiveContainer>
          <AreaChart data={points}>
            {axes}
            <YAxis tickLine={false} axisLine={false} width={70} tick={{ fontSize: 12 }} tickFormatter={(v) => Intl.NumberFormat('en-IN', { notation: 'compact' }).format(v)} />
            <Tooltip formatter={(v) => inr(v)} />
            <Area type="monotone" dataKey="gross" name="Revenue" stroke="#142a43" fill="#142a431f" strokeWidth={2.5} />
            <Area type="monotone" dataKey="commission" name="Commission" stroke="#fa8736" fill="#fa87362e" strokeWidth={2.5} />
          </AreaChart>
        </ResponsiveContainer></div>
      </Panel>
        <Panel title="Status of latest 25 bookings">
          {status.length ? (
            <>
              <div className="h-[190px]"><ResponsiveContainer>
                <PieChart>
                  <Pie data={status} dataKey="value" nameKey="name" innerRadius={55} outerRadius={82} paddingAngle={2}>
                    {status.map((s, i) => <Cell key={s.name} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer></div>
              <ul className="m-0 p-0 list-none flex flex-wrap gap-x-4 gap-y-2 capitalize">
                {status.map((s, i) => <li key={s.name} className="flex items-center gap-1.5"><i className="w-2.5 h-2.5 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />{s.name} <strong>{s.value}</strong></li>)}
              </ul>
            </>
          ) : <p className="text-admin-muted">No bookings to show.</p>}
        </Panel>
      </div>

      <Panel title={`Paid bookings, last ${period}`} to="/admin/bookings">
          <div className="h-[220px]"><ResponsiveContainer>
            <BarChart data={points}>
              {axes}
              <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={36} />
              <Tooltip />
              <Bar dataKey="bookings" name="Bookings" fill="#142a43" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer></div>
        </Panel>

      <div className="grid grid-cols-2 gap-4 max-[1100px]:grid-cols-1">
        <Panel title="Recent bookings" to="/admin/bookings">
          <Table head={['Booking', 'Customer', 'Amount', 'Status']} rows={bookings && bookings.slice(0, 6)} render={(b) => [b.bookingNumber || '—', b.guest || '—', inr(b.totalAmount ?? 0), <StatusPill value={b.bookingStatus} />]} />
        </Panel>
        <Panel title="Recent transactions" to="/admin/payments">
          <Table head={['Date', 'Method', 'Amount', 'Status']} rows={payments} render={(p) => [formatDate(p.createdAt), p.paymentMethod || '—', inr(p.amount ?? 0), <StatusPill value={p.status} />]} />
        </Panel>
        <Panel title="Pending KYC" to="/admin/vendors">
          <Table head={['Business', 'Owner', 'Phone']} rows={kyc} render={(v) => [v.businessName || '—', v.ownerName || '—', v.businessMobile || '—']} />
        </Panel>
        <Panel title="Pending properties" to="/admin/hotels">
          <Table head={['Property', 'City', 'Partner']} rows={hotels} render={(h) => [h.hotelName || '—', h.cityKey || '—', h.vendorId?.businessName || '—']} />
        </Panel>
      </div>
    </section>
  );
}