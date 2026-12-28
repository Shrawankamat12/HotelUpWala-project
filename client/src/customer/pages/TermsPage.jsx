import { Link } from 'react-router-dom';
import { ScrollText } from 'lucide-react';
import '../../styles/customer/content-pages.css';
import '../../styles/customer/cancellation-policy.css';

// Fill these in: Indian e-commerce rules require them to be shown. Empty values are hidden.
const COMPANY = {
  legalName: '',
  address: '',
  grievanceOfficer: '',
  grievancePhone: '',
  email: 'support@hotelupwala.com',
};

const SECTIONS = [
  ['Acceptance of Terms', ['These Terms & Conditions apply to everyone who uses the HotelUpWala website and services, including guests and hotel partners. By creating an account, making a booking or listing a property, you agree to them.']],
  ['About Our Service', ['HotelUpWala is an online marketplace that connects guests with independent partner hotels. The hotel provides the stay and is responsible for its rooms, facilities and services. HotelUpWala provides the booking platform, payment processing support and customer assistance.']],
  ['Eligibility and Accounts', ['You must be at least 18 years old to create an account or make a booking.', 'Give accurate information and keep your password and OTPs private. You are responsible for activity on your account. Tell us promptly if you suspect misuse.']],
  ['Bookings and Confirmation', ['Rooms may be held for a limited time while you pay. A booking is confirmed only after successful payment and, where the hotel does not offer instant booking, after the hotel accepts it.', 'If the hotel does not accept, or rooms are no longer available when payment arrives, the amount paid is refunded in full.']],
  ['Prices and Payment', ['Prices are shown in Indian Rupees. The total payable, including applicable taxes and discounts, is shown before you pay. Payments are processed by a third-party payment gateway.', 'Offers and coupons are subject to their own conditions and validity.']],
  ['Cancellation and Refunds', ['Cancellations, no-shows and refunds are governed by our Cancellation & Refund Policy and the terms shown when you book.']],
  ['Check-in and Stay', ['Carry a valid government-issued photo ID. Check-in and check-out times and house rules are set by the hotel.', 'The hotel may refuse admission for invalid identification, unlawful activity or serious breach of house rules. Guests are responsible for damage they cause to hotel property.']],
  ['Hotel Partner Responsibilities', ['Partners must provide accurate property details, photos, prices and availability, hold all licences required by law, and honour confirmed bookings.', 'Commission and payouts follow the terms agreed with the partner. HotelUpWala may suspend listings that are misleading or break these terms.']],
  ['Reviews and Content', ['Reviews must be honest and based on your own completed stay. Do not post abusive, unlawful or false content. We may remove content that breaks these rules.']],
  ['Acceptable Use', ['Do not misuse the website, attempt unauthorised access, make fraudulent bookings, scrape data or interfere with the service. We may suspend accounts involved in such activity.']],
  ['AI Chat Assistant', ['Our chat assistant gives general help and hotel suggestions. Its answers may be inaccurate. The price and terms shown at checkout apply. Do not share passwords, OTPs or card details in chat.']],
  ['Liability', ['We work to keep information accurate and the service available, but cannot guarantee it will be free from errors or interruptions.', 'To the extent permitted by law, HotelUpWala is not liable for indirect losses, and our total liability for a booking is limited to the amount paid for it. Nothing here limits your rights under consumer protection law.']],
  ['Changes and Governing Law', ['We may update these terms. The version in force when you book applies to that booking. These terms are governed by the laws of India, and disputes are subject to the jurisdiction of competent courts and consumer forums in India.']],
];

export default function TermsPage() {
  return (
    <div className="cp-page">
      <section className="cp-hero">
        <div className="wrap cp-hero-inner">
          <span className="cp-eyebrow"><ScrollText size={14} /> The details</span>
          <h1>Terms &amp; <em>Conditions</em></h1>
          <p>The rules for using HotelUpWala, in plain language. Last updated: December 2026.</p>
        </div>
      </section>

      <div className="pol-body">
        <div className="pol-list" style={{ gridTemplateColumns: '1fr' }}>
          {SECTIONS.map(([title, paragraphs], index) => (
            <article key={title} className="pol-card">
              <div>
                <h2>{index + 1}. {title}</h2>
                {paragraphs.map((text) => <p key={text}>{text}</p>)}
                {title === 'Cancellation and Refunds' && <p><Link to="/cancellation-policy">Read the Cancellation &amp; Refund Policy</Link></p>}
              </div>
            </article>
          ))}
        </div>

        <div className="pol-note">
          <p><strong>Complaints and Grievance Redressal</strong></p>
          <p>We acknowledge complaints within 48 hours and aim to resolve them within one month.</p>
          {COMPANY.grievanceOfficer && <p>Grievance Officer: {COMPANY.grievanceOfficer}</p>}
          <p>Email: <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a></p>
          {COMPANY.grievancePhone && <p>Phone: {COMPANY.grievancePhone}</p>}
          {COMPANY.legalName && <p>Operated by: {COMPANY.legalName}</p>}
          {COMPANY.address && <p>Address: {COMPANY.address}</p>}
        </div>
      </div>
    </div>
  );
}