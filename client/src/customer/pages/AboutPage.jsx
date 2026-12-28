import { ArrowRight, BadgeCheck, CalendarCheck, Check, Eye, Handshake, Search, ShieldCheck, Sparkles, Target, Wallet } from 'lucide-react';
import { Link } from 'react-router-dom';
import '../../styles/customer/about-contact.css';

const TRUST = [
  { Icon: BadgeCheck, text: 'Service ready hotels' },
  { Icon: Wallet, text: 'Transparent pricing' },
  { Icon: Handshake, text: 'Fair for partners' },
];

const REASONS = [
  'To reduce the financial burden of heavy commissions on hotel partners.',
  'To help independent and small-to-medium hotels compete in the online market.',
  'To make quality accommodation accessible at reasonable prices.',
  'To connect guests with service-ready hotels.',
  'To build long-term relationships between hotel partners and customers.',
  'To create a hospitality ecosystem where both hotels and guests benefit.',
];

const BENEFITS = [
  {
    title: 'For Hotel Partners',
    items: [
      'A more partner-friendly commission model.',
      'Greater opportunities to attract direct and online bookings.',
      'Better visibility for independent hotels.',
      'Opportunity to grow without unnecessary financial pressure.',
      'A platform focused on long-term business relationships.',
      'Support in reaching corporate and individual travellers.',
    ],
  },
  {
    title: 'For Guests',
    items: [
      'Comfortable stays at reasonable prices.',
      'Access to verified partner hotel information.',
      'Service-ready accommodation options.',
      'Easy online booking experience.',
      'Transparent pricing and cancellation policies.',
      'Options for business, family and leisure travel.',
    ],
  },
];

const STEPS = [
  { Icon: Search, title: 'Search', body: 'Choose your destination and dates, then compare hotels, rooms and prices.' },
  { Icon: CalendarCheck, title: 'Book', body: 'Pick the room that suits you and review the price and cancellation policy.' },
  { Icon: ShieldCheck, title: 'Stay', body: 'Pay securely, receive your booking details and enjoy your stay.' },
];

const VALUES = [
  { title: 'Fairness', body: 'Hotel partners and guests should both gain from every booking.' },
  { title: 'Transparency', body: 'Clear information helps people decide with confidence.' },
  { title: 'Cleanliness and Comfort', body: 'The basics of a good stay matter more than the number of stars.' },
  { title: 'Respect', body: 'Every guest and every partner deserves a warm, professional response.' },
];

function CheckList({ items }) {
  return (
    <ul className="ab-list">
      {items.map((item) => (
        <li key={item}><Check size={18} /> {item}</li>
      ))}
    </ul>
  );
}

function Heading({ eyebrow, title, children }) {
  return (
    <div className="ab-why-head">
      <span className="ab-eyebrow dark">{eyebrow}</span>
      <h2>{title}</h2>
      {children}
    </div>
  );
}

export default function AboutPage() {
  return (
    <article className="ab-page">
      <section className="ab-hero">
        <div className="wrap ab-hero-grid">
          <div className="ab-hero-copy">
            <span className="ab-eyebrow"><Sparkles size={14} /> About HotelUpWala</span>
            <h1>Great Hospitality Shouldn&rsquo;t Come at a Premium Price.</h1>
            <p>
              HotelUpWala was created with a simple vision: to make quality hospitality accessible to everyone,
              while making the hotel business fairer and more sustainable for hotel partners.
            </p>
            <div className="ab-hero-actions">
              <Link className="ab-btn gold" to="/hotels">Explore hotels <ArrowRight size={16} /></Link>
              <Link className="ab-btn ghost" to="/contact">Contact us</Link>
            </div>
            <ul className="ab-trust">
              {TRUST.map(({ Icon, text }) => <li key={text}><Icon size={16} /> {text}</li>)}
            </ul>
          </div>
        </div>
      </section>

      <section className="wrap ab-story">
        <div>
          <span className="ab-eyebrow dark">Our story</span>
          <h2>We believe there should be a better way</h2>
        </div>
        <div className="ab-prose">
          <p>
            We noticed that many hotels struggle with high commission charges from online booking platforms.
            These commissions put unnecessary financial pressure on hotel owners, making it difficult for them to
            maintain competitive room prices while delivering quality services.
          </p>
          <p>
            At the same time, guests are often forced to choose between expensive luxury hotels and budget
            accommodations where service quality can be uncertain.
          </p>
          <p><strong>We believe there should be a better way. That&rsquo;s why we created HotelUpWala.</strong></p>
        </div>
      </section>

      <section className="wrap ab-values">
        <article className="ab-value ab-value-dark">
          <span className="ab-value-icon"><Target size={22} /></span>
          <span className="ab-label">Our mission</span>
          <h3>Fair for Hotels, Better for Guests</h3>
          <p>
            To build a hospitality platform where hotel partners can grow their business without bearing an
            excessive commission burden, and guests can find comfortable, clean, reliable and service-ready
            hotels at reasonable prices.
          </p>
        </article>
        <article className="ab-value">
          <span className="ab-value-icon"><Eye size={22} /></span>
          <span className="ab-label">Our vision</span>
          <h3>A fair opportunity for every hotel</h3>
          <p>
            We envision a hospitality industry where every hotel gets a fair opportunity to grow and every guest
            gets the comfort and service they deserve. Our goal is to build a trusted hospitality network across
            India, bringing hotels and travellers together through fairness, transparency and quality service.
          </p>
        </article>
      </section>

      <section className="wrap ab-why">
        <Heading eyebrow="Our belief" title="Five-star in spirit">
          <p>
            We don&rsquo;t believe that great hospitality should only belong to five-star hotels. What matters is
            cleanliness, hospitality, comfort, professionalism and a genuine commitment to service. We may not
            promise a five-star hotel, but we aim to deliver hospitality that is never less than five-star in spirit.
          </p>
        </Heading>
      </section>

      <section className="wrap ab-why">
        <Heading eyebrow="Why we started" title="A positive change in hotel booking" />
        <div className="ab-panel"><CheckList items={REASONS} /></div>
      </section>

      <section className="wrap ab-why">
        <Heading eyebrow="Benefits" title="Benefits of joining HotelUpWala" />
        <div className="ab-values ab-benefits">
          {BENEFITS.map((group) => (
            <article className="ab-value" key={group.title}>
              <h3>{group.title}</h3>
              <CheckList items={group.items} />
            </article>
          ))}
        </div>
      </section>

      <section className="wrap ab-why">
        <Heading eyebrow="How it works" title="Your stay in three simple steps" />
        <div className="ab-feature-grid">
          {STEPS.map(({ Icon, title, body }, index) => (
            <article className="ab-feature" key={title}>
              <span className="ab-feature-no">{String(index + 1).padStart(2, '0')}</span>
              <span className="ab-feature-icon"><Icon size={22} /></span>
              <h3>{title}</h3>
              <p>{body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="wrap ab-why">
        <Heading eyebrow="Our values" title="What we stand for" />
        <div className="ab-feature-grid">
          {VALUES.map((value) => (
            <article className="ab-feature" key={value.title}>
              <h3>{value.title}</h3>
              <p>{value.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="wrap ab-cta-wrap">
        <div className="ab-cta">
          <div>
            <h2>Not Every Great Stay Needs a Five-Star Hotel.</h2>
            <p>
              Every guest deserves a comfortable stay, a welcoming experience and service that makes them feel
              valued. HotelUpWala: Service Ready Hotels. Fair for Partners. Better for Guests.
            </p>
          </div>
          <div className="ab-cta-actions">
            <Link className="ab-btn gold" to="/hotels">Explore hotels <ArrowRight size={16} /></Link>
            <Link className="ab-btn outline" to="/contact">Partner with us</Link>
          </div>
        </div>
      </section>
    </article>
  );
}