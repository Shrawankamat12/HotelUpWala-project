import { useState } from "react";
import { CalendarDays } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import { vendorService } from "../../services/vendorService.js";
import { extractError } from "../../utils/format.js";
import { Card, CardBody, ErrorBox, Loading, PageHeader, Status, displayDate, money, oneFrom, useRemote } from "../components/shared.jsx";
import { Detail } from "../components/BookingDetail.jsx";

export function BookingDetailPage() {
  const { bookingId } = useParams();
  const state = useRemote(() => vendorService.getBooking(bookingId), [bookingId]);
  const [busy, setBusy] = useState('');
  const booking = oneFrom(state.data) || {};

  const perform = async (action, label, withReason = false) => {
    let reason;
    if (withReason) {
      reason = window.prompt(`${label}: please provide a reason (at least 3 characters).`);
      if (!reason || reason.trim().length < 3) return;
    }
    setBusy(action);
    try {
      if (action === 'accept') await vendorService.acceptBooking(bookingId);
      if (action === 'reject') await vendorService.rejectBooking(bookingId, reason.trim());
      if (action === 'check-in') await vendorService.checkInBooking(bookingId);
      if (action === 'check-out') await vendorService.checkOutBooking(bookingId);
      if (action === 'no-show') await vendorService.noShowBooking(bookingId);
      if (action === 'cancel') await vendorService.cancelBooking(bookingId, reason.trim());
      toast.success(`${label} completed.`);
      state.reload();
    } catch (error) { toast.error(extractError(error)); }
    finally { setBusy(''); }
  };

  if (state.loading) return <><PageHeader title="Booking details" /><Loading /></>;
  if (state.error) return <><PageHeader title="Booking details" /><ErrorBox message={state.error} onRetry={state.reload} /></>;

  const status = booking.bookingStatus;
  const hasActions = ['pending', 'confirmed'].includes(status);
  return <>
    <PageHeader title={`Booking ${booking.bookingNumber || ''}`} description="Guest and stay details for this reservation."
      back={<Link className="vendor-auth-back" to="/vendor/bookings"><CalendarDays size={14} /> All bookings</Link>}
      actions={<Status value={status} />} />
    <div className="v-grid-two">
      <Card title="Stay details"><CardBody>
        <Detail label="Property" value={booking.hotelName || booking.hotel?.hotelName || '—'} />
        <Detail label="Room" value={booking.roomName || booking.room?.roomName || '—'} />
        <Detail label="Check-in" value={displayDate(booking.checkIn)} />
        <Detail label="Check-out" value={displayDate(booking.checkOut)} />
        <Detail label="Guests" value={`${booking.adults ?? 0} adult(s), ${booking.children ?? 0} child(ren)`} />
        <Detail label="Room count" value={booking.roomQuantity ?? booking.rooms ?? '—'} />
        <Detail label="Special requests" value={booking.guest?.specialRequests || booking.specialRequests || 'None'} />
      </CardBody></Card>
      <div style={{ display: 'grid', alignContent: 'start', gap: 16 }}>
        <Card title="Guest"><CardBody>
          {booking.guest?.masked ? (
            <p style={{ margin: 0, color: '#8190a0', fontSize: 11 }}>Guest details are revealed after payment confirmation.</p>
          ) : (
            <>
              <Detail label="Name" value={booking.guest?.primary?.name || '—'} />
              <Detail label="Email" value={booking.guest?.primary?.email || '—'} />
              <Detail label="Mobile" value={booking.guest?.primary?.mobile || '—'} />
            </>
          )}
        </CardBody></Card>
        <Card title="Payment &amp; earnings summary"><CardBody>
          <Detail label="Total amount" value={money(booking.pricing?.totalAmount ?? booking.totalAmount ?? 0)} />
          {booking.commission && <Detail label="Commission" value={`${booking.commission.percent}% (${money(booking.commission.amount)})`} />}
          {booking.commission && <Detail label="Vendor net" value={money(booking.commission.vendorNet)} />}
          <Detail label="Booking status" value={<Status value={status} />} />
          {booking.paymentStatus && <Detail label="Payment status" value={<Status value={booking.paymentStatus} />} />}
        </CardBody></Card>
      </div>
    </div>
    {hasActions && <Card title="Booking actions" style={{ marginTop: 16 }}><CardBody>
      <div className="vendor-actions">
        {status === 'pending' && <><button className="v-btn" disabled={Boolean(busy)} onClick={() => perform('accept', 'Booking accepted')}><CalendarDays size={14} /> Accept booking</button><button className="v-btn danger" disabled={Boolean(busy)} onClick={() => perform('reject', 'Booking rejected', true)}>Reject</button></>}
        {status === 'confirmed' && <><button className="v-btn" disabled={Boolean(busy)} onClick={() => perform('check-in', 'Guest checked in')}>Check in</button><button className="v-btn navy" disabled={Boolean(busy)} onClick={() => perform('check-out', 'Guest checked out')}>Check out</button><button className="v-btn secondary" disabled={Boolean(busy)} onClick={() => perform('no-show', 'No-show recorded')}>Mark no-show</button><button className="v-btn danger" disabled={Boolean(busy)} onClick={() => perform('cancel', 'Booking cancelled', true)}>Cancel booking</button></>}
      </div>
      {busy && <p style={{ color: '#8390a0', fontSize: 10 }}>Updating reservation…</p>}
    </CardBody></Card>}
  </>;
}
