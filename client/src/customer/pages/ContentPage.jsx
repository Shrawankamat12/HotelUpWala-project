import { ArrowRight, BadgePercent, ChevronDown, Mail, MapPin, Phone } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { publicApi } from '../../services/publicService.js';
import { extractError } from '../../utils/format.js';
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
  const [values, setValues] = useState({ name: '', email: '', mobile: '', subject: '', message: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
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
  const [loading, setLoading] = useState(type !== 'contact');
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const value = await (type === 'faq' ? publicApi.faqs() : type === 'offers' ? publicApi.offers() : publicApi.cms(pageConfig[type].slug));
      setData(value);
    } catch (err) {
      setError(extractError(err, 'We could not load this page.'));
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
    {data?.length ? <div className="offers-grid">{data.map((offer) => <article className="offer-card" key={offer.code}><span className="offer-glyph"><BadgePercent size={21} /></span><span className="eyebrow">{offer.weekendOnly ? 'Weekend offer' : 'A little extra'}</span><h2>{offer.title}</h2><p>{offer.description}</p><div className="offer-code"><span>Use code</span><b>{offer.code}</b><button type="button" onClick={() => { navigator.clipboard?.writeText(offer.code).then(() => toast.success('Offer code copied.')).catch(() => toast.error('Could not copy the code.')); }}>Copy code</button></div>{offer.validTill && <small>Valid through {new Date(offer.validTill).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</small>}</article>)}</div> : <div className="content-unavailable"><h2>There are no current offers.</h2><p>Come back soon for something special.</p></div>}
  </section>;

  const config = pageConfig[type];
  return <section className="page-section wrap">
    <div className="content-hero"><span className="eyebrow">{config.eyebrow}</span><h1>{data?.title || config.title}</h1>{type === 'about' && <p>A considered collection of stays and trusted hotel partners, brought together for travellers across India.</p>}</div>
    {data?.isDemoContent && <p className="demo-notice">This page contains sample copy and should be reviewed before publication.</p>}
    <CmsContent page={data} />
  </section>;
}
