import { Link } from 'react-router-dom';
import { Ban, Building2, CalendarCheck2, CalendarX2, Clock3, LifeBuoy, Mail, MapPin, UserX, Wallet } from 'lucide-react';
import '../../styles/customer/content-pages.css';
import '../../styles/customer/cancellation-policy.css';

const SUMMARY = [
  { tone: 'good', value: '100% refund', label: 'Cancel 24 hours or more before check-in' },
  { tone: 'warn', value: '1 night charged', label: 'Cancel within 24 hours of check-in' },
  { tone: 'bad', value: '1 night charged', label: 'No-show without cancellation' },
];

const ICONS = [CalendarCheck2, Clock3, UserX, Ban, Building2, Wallet, MapPin];

const SECTIONS = [
  ['Free Cancellation', 'Guests can cancel their booking up to 24 hours before the scheduled check-in time and receive a 100% refund. No cancellation charges will apply.'],
  ['Cancellation Within 24 Hours', "If a guest cancels within 24 hours of the scheduled check-in time, the cancellation charge is equal to one night's room tariff for each room booked. The remaining eligible amount is refunded."],
  ['No-Show Policy', "If the guest does not check in and has not cancelled, one night's room tariff is charged for each room booked. Any remaining eligible amount is refunded as applicable."],
  ['Non-Refundable Bookings', 'Bookings marked as non-refundable are not eligible for cancellation refunds.'],
  ['Hotel-Initiated Cancellation', 'If a partner hotel cancels a confirmed booking, the guest receives a 100% refund. HotelUpWala may also assist in arranging alternative accommodation.'],
  ['Refund Processing', 'Eligible refunds are initiated within 5–7 business days of cancellation approval. The actual credit time may vary depending on the bank or payment provider.'],
  ['Cancellation Time', "All cancellation deadlines are calculated according to the hotel's scheduled local check-in time."],
];

export default function CancellationPolicyPage() {
  return (
    <div className="cp-page">
      <section className="cp-hero">
        <div className="wrap cp-hero-inner">
          <span className="cp-eyebrow"><CalendarX2 size={14} /> The details</span>
          <h1>Cancellation &amp; Refund <em>Policy</em></h1>
          <p>Clear rules for cancellations, no-shows and refunds on HotelUpWala.</p>
        </div>
      </section>

      <div className="pol-body">
        <div className="pol-summary">
          {SUMMARY.map((item) => (
            <div key={item.label} className={`pol-stat ${item.tone}`}>
              <strong>{item.value}</strong>
              <span>{item.label}</span>
            </div>
          ))}
        </div>
        <p className="pol-hint">Non-refundable bookings are not eligible for a cancellation refund.</p>

        <div className="pol-list">
          {SECTIONS.map(([title, body], index) => {
            const Icon = ICONS[index];
            return (
              <article key={title} className="pol-card">
                <span className="pol-icon"><Icon size={22} /></span>
                <div>
                  <h2>{index + 1}. {title}</h2>
                  <p>{body}</p>
                </div>
              </article>
            );
          })}
        </div>

        <div className="pol-note">
          <p>HotelUpWala reserves the right to review exceptional cancellation requests on a case-by-case basis. The terms shown when you made your booking apply to that booking.</p>
          <p>To cancel, open <Link to="/my-bookings">My Bookings</Link>, choose the booking and select cancel. The expected refund is shown before you confirm.</p>
        </div>

        <div className="pol-cta">
          <div>
            <h2>Need help with a refund?</h2>
            <p>Our support team is happy to help.</p>
          </div>
          <div className="pol-actions">
            <Link className="pol-btn primary" to="/contact"><Mail size={16} /> Contact us</Link>
            <Link className="pol-btn" to="/support"><LifeBuoy size={16} /> Booking support</Link>
          </div>
        </div>
      </div>
    </div>
  );
}