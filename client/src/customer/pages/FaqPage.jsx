import { useState } from 'react';
import { VENDOR_PORTAL_URL } from '../../utils/constants.js';
import { Link } from 'react-router-dom';
import { ChevronDown, HelpCircle, Mail, Search, UserPlus } from 'lucide-react';
import '../../styles/customer/content-pages.css';
import '../../styles/customer/faq.css';

const FAQS = [
  {
    q: 'Why choose HotelUpWala?',
    a: ['HotelUpWala is built with a vision to make hotel bookings fairer for hotel partners and better for guests. We focus on reducing unnecessary commission pressure on hotels while helping guests find comfortable, clean and service-ready accommodation at reasonable prices.'],
  },
  {
    q: 'What makes HotelUpWala different from other hotel booking platforms?',
    a: [
      'Unlike platforms that focus mainly on bookings and commissions, HotelUpWala aims to build a balanced hospitality ecosystem. We believe both hotel partners and guests should benefit from every booking.',
      'Our focus is on fair partnerships, transparent pricing and quality service.',
    ],
  },
  {
    q: 'Why did we start HotelUpWala?',
    a: [
      'We started HotelUpWala because we noticed that high commissions were putting financial pressure on hotel owners. At the same time, guests were looking for affordable accommodation without compromising on comfort and service.',
      'We wanted to create a platform that addresses both challenges.',
    ],
  },
  {
    q: 'Is HotelUpWala only for five-star hotels?',
    a: [
      'Absolutely not!',
      'HotelUpWala welcomes hotels across different categories and budgets. Our focus is not on luxury classification but on providing comfortable accommodation and dependable hospitality.',
      'We believe a hotel doesn’t need to be five-star to deliver five-star-level care and attention.',
    ],
  },
  {
    q: 'What does “Service Ready Hotel” mean?',
    a: ['A Service Ready Hotel is a property that focuses on the essentials of a good stay:'],
    list: ['Clean and comfortable rooms.', 'Professional guest handling.', 'Basic facilities and amenities.', 'Responsive service.', 'A welcoming environment.'],
    after: 'Our aim is to help guests find hotels that are ready to serve them.',
  },
  {
    q: 'What are the benefits of joining HotelUpWala as a hotel partner?',
    a: ['Hotel partners can benefit from:'],
    list: ['A partner-friendly commission structure.', 'Additional online booking opportunities.', 'Better visibility for independent hotels.', 'Access to individual and corporate travellers.', 'Opportunities to grow their business.', 'A platform that values long-term partnerships.'],
  },
  {
    q: 'Can budget and independent hotels join HotelUpWala?',
    a: [
      'Yes! We welcome independent hotels, budget hotels, business hotels, boutique properties and other accommodation providers that meet our platform’s requirements.',
      'Our vision is to give hotels of different sizes a fair opportunity to grow.',
    ],
  },
  {
    q: 'How does HotelUpWala help guests?',
    a: [
      'HotelUpWala helps guests discover accommodation according to their budget and travel needs.',
      'We aim to make the booking experience easier through transparent information, convenient booking options and access to service-ready hotels.',
    ],
  },
  {
    q: 'Are the hotels listed on HotelUpWala verified?',
    a: ['We aim to onboard partner hotels after reviewing their property information and relevant details. Our objective is to build a reliable network of accommodation partners.'],
  },
  {
    q: 'Does HotelUpWala offer corporate hotel bookings?',
    a: ['Yes. HotelUpWala aims to serve individual travellers as well as corporate clients by connecting businesses with suitable hotel accommodation options.'],
  },
  {
    q: 'How can a hotel become a HotelUpWala partner?',
    a: ['Hotel owners and authorized representatives can register from the Register Your Hotel link on the Partner Login page. Our team will review the information and guide them through the onboarding process.'],
  },
  {
    q: 'What is the vision of HotelUpWala?',
    a: ['Our vision is to build a trusted hospitality network across India where hotel partners can grow without unnecessary financial pressure and guests can enjoy comfortable stays with quality service at reasonable prices.'],
  },
];

export default function FaqPage() {
  const [query, setQuery] = useState('');
  const text = query.trim().toLowerCase();
  const results = FAQS.map((faq, index) => ({ ...faq, no: index + 1 })).filter(
    (faq) => !text || [faq.q, ...faq.a, ...(faq.list || []), faq.after || ''].join(' ').toLowerCase().includes(text),
  );

  return (
    <div className="cp-page">
      <section className="cp-hero">
        <div className="wrap cp-hero-inner">
          <span className="cp-eyebrow"><HelpCircle size={14} /> Help centre</span>
          <h1>Frequently Asked <em>Questions</em></h1>
          <p>Everything guests and hotel partners ask about HotelUpWala.</p>
          <label className="cp-search">
            <Search size={18} />
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search questions" aria-label="Search questions" />
          </label>
        </div>
      </section>

      <div className="faq-body">
        {results.map((faq) => (
          <details key={faq.q} className="faq-item">
            <summary>
              <span className="faq-no">{String(faq.no).padStart(2, '0')}</span>
              <span className="faq-q">{faq.q}</span>
              <ChevronDown size={20} />
            </summary>
            <div className="faq-a">
              {faq.a.map((para) => <p key={para}>{para}</p>)}
              {faq.list && <ul>{faq.list.map((item) => <li key={item}>{item}</li>)}</ul>}
              {faq.after && <p>{faq.after}</p>}
            </div>
          </details>
        ))}
        {!results.length && <p className="faq-empty">No question matches your search. Please contact us.</p>}

        <div className="faq-cta">
          <h2>Still have questions?</h2>
          <p>Whether you are a hotel owner looking to grow your business or a traveller searching for a comfortable stay, we are here to help.</p>
          <div>
            <Link className="faq-btn primary" to="/contact"><Mail size={16} /> Contact us</Link>
            <a className="faq-btn" href={`${VENDOR_PORTAL_URL}/vendor/login`}><UserPlus size={16} /> Partner login</a>
          </div>
          <small>HotelUpWala – Service Ready Hotels. Fair for Partners. Better for Guests.</small>
        </div>
      </div>
    </div>
  );
}