import {
  ArrowRight, Building2, CalendarCheck, CalendarDays, CircleDollarSign, DoorOpen, Hotel,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { vendorService } from '../../services/vendorService.js';
import { inr } from '../../utils/format.js';
import {
  PageHeader, Card, CardBody, Table, Loading, ErrorBox, rowsFrom, useRemote, displayDate,
} from '../components/shared.jsx';

const valueOrDash = (value) =>
  value === undefined || value === null ? '—' : Number(value).toLocaleString('en-IN');

export default function DashboardPage() {
  const state = useRemote(async () => {
    const [dash, summary, statement, hotels] = await Promise.all([
      vendorService.dashboard(),
      vendorService.financeSummary().catch(() => ({})),
      vendorService.financeStatement({}).catch(() => ({ entries: [] })),
      vendorService.listHotels({ page: 1, limit: 50 }).catch(() => ({ data: [] })),
    ]);
    return { dash, summary, statement, hotels };
  }, []);

  if (state.loading) {
    return (
      <>
        <PageHeader
          title="Welcome to your workspace"
          description="A clear picture of how your hospitality business is doing."
        />
        <Loading />
      </>
    );
  }
  if (state.error) {
    return (
      <>
        <PageHeader title="Welcome to your workspace" description="Your business, at a glance." />
        <ErrorBox message={state.error} onRetry={state.reload} />
      </>
    );
  }

  const data = state.data?.dash || {};
  const summary = state.data?.summary || {};
  const hotelList = rowsFrom(state.data?.hotels);
  const activeProperties = hotelList.filter((h) => h.approvalStatus === 'approved' && h.isActive).length;
  const pendingProperties = hotelList.filter((h) => h.approvalStatus === 'pending').length;

  const monthly = data.monthlyRevenue || {};
  const bookings = rowsFrom(data.recentBookings);
  const entries = (state.data?.statement?.entries || []).slice(-10).map((e) => ({
    date: displayDate(e.date),
    gross: Number(e.gross || 0),
    net: Number(e.pendingChange || e.availableChange || 0),
  }));

  const columns = [
    {
      key: 'bookingNumber',
      label: 'Booking',
      render: (row) => (
        <>
          <b className="v-table-primary">{row.bookingNumber || row.id || 'Booking'}</b>
          <span className="v-table-sub">
            {row.guest?.primary?.name || (row.guest?.masked ? 'Guest hidden until paid' : 'Guest')}
          </span>
        </>
      ),
    },
    {
      key: 'hotel',
      label: 'Property',
      render: (row) => row.hotelName || row.hotel?.hotelName || '—',
    },
    {
      key: 'checkIn',
      label: 'Check-in',
      render: (row) => displayDate(row.checkIn),
    },
    {
      key: 'bookingStatus',
      label: 'Status',
      render: (row) => (
        <span className={`v-pill ${row.bookingStatus || ''}`}>
          {String(row.bookingStatus || '—').replace(/_/g, ' ')}
        </span>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        eyebrow="Your business at a glance"
        title="Good day, partner."
        description="Here’s what’s happening across your properties today."
        actions={
          <Link className="v-btn" to="/vendor/properties/new">
            <Building2 size={15} /> Add a property
          </Link>
        }
      />

      <div className="v-stat-grid">
        <Stat
          icon={Hotel}
          label="Properties"
          value={valueOrDash(data.totalProperties)}
          note={`${activeProperties} active · ${pendingProperties} pending`}
        />
        <Stat
          icon={CalendarCheck}
          label="Bookings to date"
          value={valueOrDash(data.totalBookings)}
          note="Paid and confirmed stays"
        />
        <Stat
          icon={CalendarDays}
          label="Awaiting response"
          value={valueOrDash(data.pendingBookings)}
          note="Bookings needing your attention"
        />
        <Stat
          icon={CircleDollarSign}
          label="Net earnings this month"
          value={monthly.netEarnings === undefined ? '—' : inr(monthly.netEarnings)}
          note={`Available: ${inr(summary.availableBalance || 0)}`}
        />
      </div>

      {entries.length > 0 && (
        <Card title="Recent ledger activity & earnings" style={{ marginBottom: 16 }}>
          <CardBody>
            <div style={{ width: '100%', height: 220 }}>
              <ResponsiveContainer>
                <BarChart data={entries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#eef1f5" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v) => inr(v)} />
                  <Bar dataKey="gross" name="Gross booking" fill="#102A43" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="net" name="Net change" fill="#FF8A34" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardBody>
        </Card>
      )}

      <div className="v-grid-two">
        <Card
          title="Recent bookings"
          action={
            <Link to="/vendor/bookings" className="v-link">
              All bookings <ArrowRight size={13} style={{ verticalAlign: 'middle' }} />
            </Link>
          }
        >
          <Table
            columns={columns}
            rows={bookings}
            empty={{
              icon: CalendarDays,
              title: 'No bookings yet',
              description: 'When guests book a stay, you’ll see reservations here.',
            }}
          />
        </Card>
        <div style={{ display: 'grid', alignContent: 'start', gap: 16 }}>
          <Card title="Today at your properties">
            <CardBody>
              <QuickNumber icon={DoorOpen} label="Check-ins" value={valueOrDash(data.todaysCheckIns)} />
              <QuickNumber icon={CalendarDays} label="Check-outs" value={valueOrDash(data.todaysCheckOuts)} />
              <QuickNumber
                icon={Building2}
                label="Rooms available"
                value={
                  data.availableRoomsToday === undefined
                    ? '—'
                    : `${valueOrDash(data.availableRoomsToday)}${data.totalRoomsToday === undefined ? '' : ` / ${valueOrDash(data.totalRoomsToday)}`}`
                }
              />
            </CardBody>
          </Card>
          <Card title="Earnings & payouts">
            <CardBody>
              <div className="v-stat-value" style={{ marginTop: 0 }}>
                {summary.availableBalance === undefined ? '—' : inr(summary.availableBalance)}
              </div>
              <p style={{ margin: '6px 0 15px', color: '#8995a4', fontSize: 10.5 }}>
                Pending settlement: {inr(summary.pendingSettlement || 0)} · Total net:{' '}
                {inr(summary.totalNetEarnings || 0)}
              </p>
              <Link to="/vendor/earnings" className="v-link">
                View finance details <ArrowRight size={13} style={{ verticalAlign: 'middle' }} />
              </Link>
            </CardBody>
          </Card>
        </div>
      </div>
    </>
  );
}

function Stat({ icon: Icon, label, value, note }) {
  return (
    <div className="v-stat">
      <div className="v-stat-top">
        {label}
        <span className="v-stat-icon">
          <Icon size={16} />
        </span>
      </div>
      <div className="v-stat-value">{value}</div>
      <div className="v-stat-note">{note}</div>
    </div>
  );
}

function QuickNumber({ icon: Icon, label, value }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '7px 0' }}>
      <span className="v-stat-icon">
        <Icon size={15} />
      </span>
      <span style={{ flex: 1, color: '#637286', fontSize: 11 }}>{label}</span>
      <b style={{ color: '#20344b', fontSize: 13 }}>{value}</b>
    </div>
  );
}
