import { useCallback, useEffect, useState } from 'react';
import {
  ArrowDownRight, ArrowRight, ArrowUpRight, Building2, CalendarCheck, CircleDollarSign, RefreshCw, Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { adminService } from '../../services/adminService.js';
import ErrorState from '../../components/ui/ErrorState.jsx';
import { PageLoader } from '../../components/ui/LoadingState.jsx';
import { extractError, formatDateTime, inr } from '../../utils/format.js';
import { getRows } from '../utils/adminUtils.js';

const metrics = [
  { key: 'totalBookings', title: 'Total bookings', icon: CalendarCheck, format: 'number', tint: 'orange', link: '/admin/bookings' },
  { key: 'totalRevenue', title: 'Gross revenue', icon: CircleDollarSign, format: 'money', tint: 'green', link: '/admin/reports' },
  { key: 'approvedVendors', title: 'Approved vendors', icon: Building2, format: 'number', tint: 'blue', link: '/admin/vendors' },
  { key: 'totalCustomers', title: 'Customers', icon: Users, format: 'number', tint: 'purple', link: '/admin/customers' },
  { key: 'totalHotels', title: 'Total properties', icon: Building2, format: 'number', tint: 'orange', link: '/admin/hotels' },
  { key: 'platformCommission', title: 'Platform commission', icon: CircleDollarSign, format: 'money', tint: 'green', link: '/admin/reports' },
];

function findMetric(data, keys) {
  for (const key of keys) {
    const value = key.split('.').reduce((result, part) => result?.[part], data);
    if (value !== undefined && value !== null) return value;
  }
  return null;
}

export default function AdminDashboardPage() {
  const [data, setData] = useState(null);
  const [recentBookings, setRecentBookings] = useState([]);
  const [revenueSeries, setRevenueSeries] = useState([]);
  const [auditItems, setAuditItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [dash, bookingsRes, revenueRes, auditRes] = await Promise.all([
        adminService.dashboard(),
        adminService.listBookings({ page: 1, limit: 6 }).catch(() => ({ data: [] })),
        adminService.getReport('revenue', {}).catch(() => ({ rows: [] })),
        adminService.listAuditLogs({ page: 1, limit: 6 }).catch(() => ({ data: [] })),
      ]);
      setData(dash);
      setRecentBookings(getRows(bookingsRes));
      setRevenueSeries(Array.isArray(revenueRes?.rows) ? revenueRes.rows : getRows(revenueRes));
      setAuditItems(getRows(auditRes));
    } catch (err) {
      setError(extractError(err, 'Could not load dashboard metrics.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, refresh]);

  if (loading) return <div className="admin-page"><PageLoader message="Loading your dashboard…" /></div>;
  if (error) return <div className="admin-page"><ErrorState message={error} onRetry={() => setRefresh((k) => k + 1)} /></div>;

  const namedMetrics = [
    { ...metrics[0], value: findMetric(data, ['totalBookings', 'bookings', 'bookingCount']) },
    { ...metrics[1], value: findMetric(data, ['totalRevenue', 'revenue', 'grossRevenue']) },
    { ...metrics[2], value: findMetric(data, ['approvedVendors']) },
    { ...metrics[3], value: findMetric(data, ['totalCustomers', 'customers', 'customerCount']) },
    { ...metrics[4], value: findMetric(data, ['totalHotels']) },
    { ...metrics[5], value: findMetric(data, ['platformCommission']) },
  ];

  const attention = [
    ['pendingVendors', 'Vendors awaiting review', '/admin/vendors'],
    ['pendingHotelApprovals', 'Hotels awaiting moderation', '/admin/hotels'],
    ['refunds.outstandingCount', 'Refunds to review', '/admin/payments'],
    ['pendingPayouts.count', 'Payouts awaiting approval', '/admin/payouts'],
  ]
    .map(([key, label, link]) => ({ key, label, link, value: findMetric(data, [key]) }))
    .filter((item) => item.value !== null);

  return (
    <section className="admin-page">
      <div className="admin-page-heading admin-dashboard-heading">
        <div>
          <span className="admin-eyebrow">OVERVIEW</span>
          <h1>Good to see you</h1>
          <p>Here’s what’s happening across your marketplace.</p>
        </div>
        <button className="admin-button secondary" onClick={() => setRefresh((k) => k + 1)}>
          <RefreshCw size={16} /> Refresh data
        </button>
      </div>

      <div className="admin-metric-grid">
        {namedMetrics.map(({ key, title, icon: Icon, format, tint, link, value }) => (
          <Link to={link} className="admin-metric-card" key={key}>
            <div className={`admin-metric-icon ${tint}`}>
              <Icon size={20} />
            </div>
            <div className="admin-metric-title">{title}</div>
            <strong>
              {value === null
                ? '—'
                : format === 'money'
                  ? inr(value)
                  : Number(value).toLocaleString('en-IN')}
            </strong>
            <span className="admin-metric-link">
              View details <ArrowRight size={14} />
            </span>
          </Link>
        ))}
      </div>

      <div className="admin-dashboard-grid">
        <section className="admin-panel admin-attention-panel">
          <div className="admin-panel-title">
            <div>
              <span className="admin-eyebrow">NEEDS ATTENTION</span>
              <h2>Review queue</h2>
            </div>
            <span className="admin-title-icon">
              <ArrowUpRight size={18} />
            </span>
          </div>
          {attention.length ? (
            <div className="admin-queue-list">
              {attention.map((item) => (
                <Link key={item.key} to={item.link}>
                  <span>
                    <i className={Number(item.value) > 0 ? 'queue-dot attention' : 'queue-dot'} />
                    {item.label}
                  </span>
                  <strong>
                    {Number(item.value).toLocaleString('en-IN')}
                    <ArrowRight size={15} />
                  </strong>
                </Link>
              ))}
            </div>
          ) : (
            <div className="admin-queue-empty">
              <span className="admin-check-circle">✓</span>
              <div>
                <strong>You’re all caught up</strong>
                <p>No pending queues were returned by the dashboard.</p>
              </div>
            </div>
          )}
        </section>

        <section className="admin-panel admin-quick-panel">
          <div>
            <span className="admin-eyebrow">QUICK ACCESS</span>
            <h2>Operations</h2>
          </div>
          <div className="admin-quick-links">
            <Link to="/admin/vendors">
              <Building2 size={18} /> Review vendor applications <ArrowRight size={15} />
            </Link>
            <Link to="/admin/bookings">
              <CalendarCheck size={18} /> Manage bookings <ArrowRight size={15} />
            </Link>
            <Link to="/admin/payouts">
              <CircleDollarSign size={18} /> Payouts &amp; ledger <ArrowRight size={15} />
            </Link>
            <Link to="/admin/reports">
              <ArrowDownRight size={18} /> Explore reports <ArrowRight size={15} />
            </Link>
          </div>
        </section>
      </div>

      <section className="admin-panel" style={{ padding: 20, marginBottom: 18 }}>
        <div className="admin-panel-title">
          <div>
            <span className="admin-eyebrow">REVENUE TREND</span>
            <h2>Gross booking revenue &amp; commission</h2>
          </div>
          <Link to="/admin/reports" className="admin-inline-link">
            Full reports <ArrowRight size={14} />
          </Link>
        </div>
        {revenueSeries.length > 0 ? (
          <div style={{ width: '100%', height: 260 }}>
            <ResponsiveContainer>
              <AreaChart data={revenueSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip formatter={(v) => inr(v)} />
                <Area type="monotone" dataKey="gross" name="Gross revenue" stroke="#102A43" fill="#102A4322" />
                <Area type="monotone" dataKey="commission" name="Commission" stroke="#FF8A34" fill="#FF8A3433" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="admin-dashboard-empty">No paid bookings recorded for the revenue trend chart yet.</div>
        )}
      </section>

      <div className="admin-dashboard-grid">
        <section className="admin-panel admin-recent-panel">
          <div className="admin-panel-title">
            <div>
              <span className="admin-eyebrow">LATEST ACTIVITY</span>
              <h2>Recent bookings</h2>
            </div>
            <Link to="/admin/bookings" className="admin-inline-link">
              All bookings <ArrowRight size={14} />
            </Link>
          </div>
          {recentBookings.length ? (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Booking</th>
                    <th>Customer</th>
                    <th>Hotel</th>
                    <th>Amount</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {recentBookings.slice(0, 6).map((booking, index) => (
                    <tr key={booking._id || booking.id || index}>
                      <td>{booking.bookingNumber || booking.id || 'Booking'}</td>
                      <td>{booking.guest || booking.customer?.name || '—'}</td>
                      <td>{booking.hotel || booking.hotelName || '—'}</td>
                      <td>{inr(booking.totalAmount ?? 0)}</td>
                      <td>
                        <span className="admin-status">
                          {String(booking.bookingStatus || '—').replace(/_/g, ' ')}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="admin-dashboard-empty">No recent booking activity is available.</div>
          )}
        </section>

        <section className="admin-panel admin-recent-panel">
          <div className="admin-panel-title">
            <div>
              <span className="admin-eyebrow">AUDIT TRAIL</span>
              <h2>Recent admin actions</h2>
            </div>
            <Link to="/admin/audit" className="admin-inline-link">
              Full audit log <ArrowRight size={14} />
            </Link>
          </div>
          {auditItems.length ? (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Action</th>
                    <th>Actor</th>
                    <th>When</th>
                  </tr>
                </thead>
                <tbody>
                  {auditItems.slice(0, 6).map((log, index) => (
                    <tr key={log._id || index}>
                      <td>{log.action}</td>
                      <td>{log.actorId?.name || 'System'}</td>
                      <td>{formatDateTime(log.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="admin-dashboard-empty">No recent audit entries recorded yet.</div>
          )}
        </section>
      </div>
    </section>
  );
}
