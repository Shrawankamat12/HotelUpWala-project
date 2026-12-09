import { ArrowRight, BadgePercent, ChevronDown, Compass, Handshake, Mail, MapPin, Phone, Search, ShieldCheck, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { publicApi } from '../../services/publicService.js';
import { extractError } from '../../utils/format.js';
import { customerImageUrl } from '../utils/media.js';
import { ABOUT_EDITORIAL_PHOTO } from '../utils/heroImages.js';
import { partitionOffers } from '../utils/offers.js';
import { contactSchema } from '../../validations/schemas.js';
import ErrorState from '../../components/ui/ErrorState.jsx';
import { PageLoader } from '../../components/ui/LoadingState.jsx';

const pageConfig = {
  about: { title: 'A more thoughtful way to find your stay.', eyebrow: 'Our story', slug: 'about' },
  'privacy-policy': { title: 'Privacy policy', eyebrow: 'The details', slug: 'privacy-policy' },
  'terms-conditions': { title: 'Terms & conditions', eyebrow: 'The details', slug: 'terms-conditions' },
  'cancellation-policy': { title: 'Cancellation policy', eyebrow: 'The details', slug: 'cancellation-policy' },
};

function CmsContent({ page }) {
  const content = page?.content?.trim();
  const sections = page?.sections || [];
  if (!content && !sections.length) return <div className="content-unavailable"><h2>More information is on its way.</h2><p>This page has not been published yet. Please contact our team if you need help.</p><Link className="subtle-link" to="/contact">Contact us <ArrowRight size={15} /></Link></div>;
  return <div className="cms-content">
    {content && <div className="cms-copy">{content}</div>}
    {sections.map((section) => <section key={section.key || section.title}><h2>{section.title}</h2>{section.body && <p>{section.body}</p>}{section.items?.length > 0 && <ul>{section.items.map((item) => <li key={item}>{item}</li>)}</ul>}</section>)}
  </div>;
}

function ContactPage() {
  const [searchParams] = useSearchParams();
  const [values, setValues] = useState({ name: '', email: '', mobile: '', subject: searchParams.get('subject') || '', message: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const subjectParam = searchParams.get('subject');
    if (subjectParam) {
      setValues((current) => ({ ...current, subject: subjectParam }));
    }
  }, [searchParams]);
  const submit = async (event) => {
    event.preventDefault();
    setError('');
    const parsed = contactSchema.safeParse(values);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Check the information you entered.');
      return;
    }
    setBusy(true);
    try {
      await publicApi.contact({ ...parsed.data, mobile: parsed.data.mobile || undefined });
      toast.success('Your message has been received. Thank you for reaching out.');
      setValues({ name: '', email: '', mobile: '', subject: '', message: '' });
    } catch (err) {
      const message = extractError(err, 'We could not send your message right now.');
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  };
  const set = (key) => (event) => setValues((current) => ({ ...current, [key]: event.target.value }));
  return <section className="page-section wrap">
    <div className="content-hero"><span className="eyebrow">We’re here to help</span><h1>Tell us what’s on your mind.</h1><p>Questions, feedback, or a note about your next trip—we’d love to hear from you.</p></div>
    <div className="contact-grid">
      <form className="contact-form" onSubmit={submit}>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="form-two"><label className="form-field">Your name<input value={values.name} onChange={set('name')} required /></label><label className="form-field">Email address<input type="email" value={values.email} onChange={set('email')} required /></label></div>
        <div className="form-two"><label className="form-field">Mobile number <span className="field-optional">(optional)</span><input type="tel" value={values.mobile} onChange={set('mobile')} /></label><label className="form-field">Subject<input value={values.subject} onChange={set('subject')} required /></label></div>
        <label className="form-field">How can we help?<textarea rows="6" value={values.message} onChange={set('message')} required /></label>
        <button className="huw-btn" disabled={busy}>{busy ? 'Sending…' : 'Send your message'}</button>
      </form>
      <aside className="contact-aside">
        <span className="eyebrow">Get in touch</span><h2>A real person, ready to help.</h2>
        <div><Mail size={18} /><p><b>Email</b><span>Use the contact form and our team will be in touch.</span></p></div>
        <div><Phone size={18} /><p><b>Phone</b><span>Reach us using the support number shared with your booking.</span></p></div>
        <div><MapPin size={18} /><p><b>Hotel partners</b><span>Looking to list a property? Tell us a little about it above.</span></p></div>
      </aside>
    </div>
  </section>;
}

export default function ContentPage({ type }) {
  const [data, setData] = useState(null);
  const [suppressedOffersCount, setSuppressedOffersCount] = useState(0);
  const [loading, setLoading] = useState(type !== 'contact');
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    setSuppressedOffersCount(0);
    try {
      const value = await (
        type === 'faq' ? publicApi.faqs()
          : type === 'offers' ? publicApi.offers()
            : type === 'about' ? publicApi.home().then((home) => home?.about || null)
              : publicApi.cms(pageConfig[type].slug)
      );
      if (type === 'offers') {
        const { visible, suppressedCount } = partitionOffers(value);
        setData(visible);
        setSuppressedOffersCount(suppressedCount);
      } else {
        setData(value);
      }
    } catch (err) {
      if (type === 'about') setData(null);
      else setError(extractError(err, 'We could not load this page.'));
    } finally {
      setLoading(false);
    }
  }, [type]);
  useEffect(() => { if (type !== 'contact') load(); }, [load, type]);

  if (type === 'contact') return <ContactPage />;
  if (loading) return <PageLoader message="Gathering the details..." />;
  if (error) return <section className="wrap page-section"><ErrorState message={error} onRetry={load} /></section>;

  if (type === 'faq') return <section className="page-section wrap">
    <div className="content-hero"><span className="eyebrow">A few helpful answers</span><h1>Frequently asked questions.</h1><p>Need a hand? Start here, or <Link to="/contact">get in touch with us</Link>.</p></div>
    {data?.length ? <div className="faq-list">{data.map((faq) => <details className="faq-item" key={faq.id || faq._id || faq.question}><summary>{faq.question}<ChevronDown size={18} /></summary><p>{faq.answer}</p>{faq.category && <span className="faq-category">{faq.category}</span>}</details>)}</div> : <div className="content-unavailable"><h2>No questions have been published yet.</h2><Link className="subtle-link" to="/contact">Ask us directly <ArrowRight size={15} /></Link></div>}
  </section>;

  if (type === 'offers') return <section className="page-section wrap">
    <div className="content-hero"><span className="eyebrow">Thoughtful little extras</span><h1>Offers for your next escape.</h1><p>Explore current offers published by HotelUpWala.</p></div>
    {suppressedOffersCount > 0 && data?.length > 0 && <p className="offers-suppressed-note" role="status">Some current offers are unavailable. Please check back soon.</p>}
    {data?.length ? (
      <div className="offers-grid">
        {data.map((offer) => (
          <article className="offer-card" key={offer.code}>
            <span className="offer-glyph"><BadgePercent size={21} /></span>
            <span className="eyebrow">{offer.weekendOnly ? 'Weekend offer' : 'A little extra'}</span>
            <h2>{offer.title}</h2>
            <p>{offer.description}</p>
            <div className="offer-code">
              <span>Use code</span><b>{offer.code}</b>
              <button type="button" onClick={() => { navigator.clipboard?.writeText(offer.code).then(() => toast.success('Offer code copied.')).catch(() => toast.error('Could not copy the code.')); }}>Copy code</button>
            </div>
            {offer.validTill && <small>Valid through {new Date(offer.validTill).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</small>}
            <Link className="huw-btn line offer-explore-link" to="/hotels">Explore Hotels <ArrowRight size={15} /></Link>
          </article>
        ))}
      </div>
    ) : suppressedOffersCount > 0 ? (
      <div className="content-unavailable">
        <h2>No offers to show right now.</h2>
        <p>Please check back soon for the latest offers.</p>
        <Link className="huw-btn line" to="/hotels">Explore Hotels <ArrowRight size={15} /></Link>
      </div>
    ) : (
      <div className="content-unavailable">
        <h2>There are no current offers.</h2>
        <p>Come back soon for something special.</p>
        <Link className="huw-btn line" to="/hotels">Explore Hotels <ArrowRight size={15} /></Link>
      </div>
    )}
  </section>;

  if (type === 'about') return (
    <article className="about-page">
      <section className="about-hero page-section">
        <div className="wrap about-hero-grid">
          <div className="about-hero-copy">
            <span className="eyebrow">About HotelUpWala</span>
            <h1>{data?.title || 'Thoughtful stays, brought closer.'}</h1>
            <p>{data?.content || 'We help travellers across India discover hotels, compare their choices and complete their bookings with clarity.'}</p>
          </div>
          <figure className="about-hero-media">
            <img
              src={customerImageUrl(data?.image) || ABOUT_EDITORIAL_PHOTO.src}
              alt={data?.image ? 'HotelUpWala story' : ABOUT_EDITORIAL_PHOTO.title}
            />
            {!data?.image && <figcaption className="about-photo-credit">
              Photo: <a href={ABOUT_EDITORIAL_PHOTO.source} target="_blank" rel="noreferrer">{ABOUT_EDITORIAL_PHOTO.artist}</a>
              {' · '}<a href={ABOUT_EDITORIAL_PHOTO.licenseUrl} target="_blank" rel="noreferrer">{ABOUT_EDITORIAL_PHOTO.license}</a>
            </figcaption>}
          </figure>
        </div>
      </section>
      {(() => {
        const sections = (data?.sections || []).filter((section) => section.visible !== false);
        const byKey = (key) => sections.find((section) => section.key === key);
        const story = byKey('story');
        const mission = byKey('mission');
        const vision = byKey('vision');
        const why = byKey('why');
        const features = sections.filter((section) => section.key?.startsWith('feature-'));
        const hasConfiguredFeatures = (data?.sections || []).some((section) => section.key?.startsWith('feature-'));
        const featureIcons = { discovery: Search, partners: Handshake, booking: ShieldCheck, destinations: Compass };
        const defaults = [
          { key: 'discovery', title: 'Easy Hotel Discovery', body: 'Search destinations, dates and property types in one focused flow.' },
          { key: 'partners', title: 'Trusted Hotel Partners', body: 'Explore stays managed through the HotelUpWala hotel partner network.' },
          { key: 'booking', title: 'Simple Booking Experience', body: 'Move from hotel details and room selection through checkout with clear steps.' },
          { key: 'destinations', title: 'Destinations Across India', body: 'Discover stays in cities and destinations published through live platform data.' },
        ];
        const visibleFeatures = hasConfiguredFeatures ? features : defaults;
        return (
          <>
            <section className="page-section wrap about-story">
              <div><span className="eyebrow">Our story</span><h2>{story?.title || 'Making hotel discovery feel simpler'}</h2></div>
              <p>{story?.body || 'HotelUpWala brings hotel details, availability and booking tools into one customer experience. The platform is designed to help people explore destinations and choose stays that suit their trip, with information sourced from hotel partners and the platform’s live inventory.'}</p>
            </section>
            <section className="page-section section-wash">
              <div className="wrap about-values">
                <article><span className="eyebrow">Our mission</span><h2>{mission?.title || 'Make every stay easier to find'}</h2><p>{mission?.body || 'Present useful hotel information and straightforward booking steps so travellers can make informed decisions.'}</p></article>
                <article><span className="eyebrow">Our vision</span><h2>{vision?.title || 'Be a trusted travel stay companion'}</h2><p>{vision?.body || 'Build a clear, responsive platform that connects travellers with hotel partners across India.'}</p></article>
              </div>
            </section>
            <section className="page-section wrap">
              <div className="section-heading"><div><span className="eyebrow">Why choose us</span><h2>{why?.title || 'Built around the booking journey'}</h2>{why?.body && <p>{why.body}</p>}</div></div>
              <div className="about-feature-grid">
                {visibleFeatures.map((feature) => {
                  const key = feature.key.replace(/^feature-/, '');
                  const Icon = featureIcons[feature.icon || key] || Sparkles;
                  return <article key={feature.key}><span className="about-feature-icon"><Icon size={20} /></span><h3>{feature.title}</h3><p>{feature.body}</p></article>;
                })}
              </div>
            </section>
          </>
        );
      })()}
    </article>
  );

  const config = pageConfig[type];
  return <section className="page-section wrap">
    <div className="content-hero"><span className="eyebrow">{config.eyebrow}</span><h1>{data?.title || config.title}</h1>{type === 'about' && <p>A considered collection of stays and trusted hotel partners, brought together for travellers across India.</p>}</div>
    {data?.isDemoContent && <p className="demo-notice">This page contains sample copy and should be reviewed before publication.</p>}
    <CmsContent page={data} />
  </section>;
}
