import {
  ArrowLeft, ArrowRight, BedDouble, Building2, Check, Compass, Copy, Gem, Home as HomeIcon,
  KeyRound, Landmark, MapPin, ShieldCheck, Sparkles, Umbrella, Wallet,
} from 'lucide-react';
import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { publicApi } from '../../services/publicService.js';
import { extractError, inr } from '../../utils/format.js';
import { PROPERTY_TYPES } from '../../utils/constants.js';
import { customerImageUrl } from '../utils/media.js';
import { DEFAULT_HERO_INTERVAL, getHeroSlides } from '../utils/heroImages.js';
import { getHomepageSectionLayout } from '../utils/homepageSections.js';
import HotelCard from '../../components/ui/HotelCard.jsx';
import HotelSearchForm from '../../components/ui/HotelSearchForm.jsx';
import ErrorState from '../../components/ui/ErrorState.jsx';
import { PageLoader } from '../../components/ui/LoadingState.jsx';
import { partitionOffers } from '../utils/offers.js';

const PROPERTY_META = {
  Hotel: { icon: Building2, tagline: 'Comfort in the heart of the city' },
  Resort: { icon: Umbrella, tagline: 'Pools, views and slow weekends' },
  'Boutique Hotel': { icon: Gem, tagline: 'Small, stylish and full of character' },
  'Budget Inn': { icon: Wallet, tagline: 'Clean, simple and easy on the pocket' },
  Homestay: { icon: HomeIcon, tagline: 'Live like a local with warm hosts' },
  Villa: { icon: Landmark, tagline: 'Private space for family and friends' },
  Hostel: { icon: BedDouble, tagline: 'Social stays for solo travellers' },
  'Guest House': { icon: KeyRound, tagline: 'Homely rooms with personal service' },
};

const TRUST_ITEMS = [
  { icon: ShieldCheck, title: 'Trusted hotel partners', text: 'Verified properties and clear pricing' },
  { icon: Compass, title: 'Stays worth the journey', text: 'Hand-picked places across India' },
  { icon: Sparkles, title: 'Thoughtful from search to stay', text: 'Simple booking, easy cancellation' },
];

function offerBadge(offer) {
  const value = Number(offer?.value);
  if (!Number.isFinite(value) || value <= 0) return 'Offer';
  return offer.discountType === 'flat' ? `${inr(value)} off` : `${value}% off`;
}

function offerTerms(offer) {
  const terms = [];
  if (offer.discountType === 'percentage' && Number(offer.maxDiscount) > 0) terms.push(`Up to ${inr(offer.maxDiscount)}`);
  if (Number(offer.minBookingAmount) > 0) terms.push(`Min. booking ${inr(offer.minBookingAmount)}`);
  if (offer.firstBookingOnly) terms.push('First booking only');
  if (offer.weekendOnly) terms.push('Weekend stays');
  if (offer.validTill) {
    const date = new Date(offer.validTill);
    if (!Number.isNaN(date.getTime())) {
      terms.push(`Valid till ${date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`);
    }
  }
  return terms;
}

function SafeAction({ href, children, className }) {
  const destination = typeof href === 'string' && href.trim() ? href.trim() : '/hotels';
  if (/^https?:\/\//i.test(destination)) {
    return <a className={className} href={destination} target="_blank" rel="noreferrer">{children}</a>;
  }
  if (destination.startsWith('/') && !destination.startsWith('//')) {
    return <Link className={className} to={destination}>{children}</Link>;
  }
  return null;
}

export default function HomePage() {
  const [home, setHome] = useState(null);
  const [offers, setOffers] = useState([]);
  const [suppressedOffersCount, setSuppressedOffersCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [email, setEmail] = useState('');
  const [subscribing, setSubscribing] = useState(false);
  const [heroIndex, setHeroIndex] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [copiedCode, setCopiedCode] = useState('');

  const loadHome = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const homeData = await publicApi.home();
      setHome(homeData);
      const { visible, suppressedCount } = partitionOffers(homeData?.offers);
      setOffers(visible);
      setSuppressedOffersCount(suppressedCount);
    } catch (err) {
      setError(extractError(err, 'We could not load our stays right now.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadHome(); }, [loadHome]);
  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const updatePreference = (event) => setReducedMotion(event.matches);
    setReducedMotion(preference.matches);
    if (preference.addEventListener) preference.addEventListener('change', updatePreference);
    else preference.addListener?.(updatePreference);
    return () => {
      if (preference.removeEventListener) preference.removeEventListener('change', updatePreference);
      else preference.removeListener?.(updatePreference);
    };
  }, []);

  const featuredHotels = home?.featuredHotels || [];
  const destinations = home?.destinations || [];
  const offerBanners = (home?.banners || []).filter((banner) => ['offer', 'promo'].includes(banner.placement));
  const heroSlides = useMemo(() => getHeroSlides(home), [home]);
  const heroSlide = heroSlides[heroIndex % heroSlides.length];
  const heroImage = heroSlide?.image || '';
  const heroPhotoCredit = heroSlide?.credit;
  const sectionLayout = useMemo(() => getHomepageSectionLayout(home?.sections), [home?.sections]);
  const configuredInterval = Number(home?.heroIntervalMs);
  const heroInterval = Number.isFinite(configuredInterval)
    ? Math.max(2500, Math.min(15000, configuredInterval))
    : DEFAULT_HERO_INTERVAL;

  // Every supported property type gets a tile. Image, description and stay count come from the
  // admin-managed category when one exists; types with a known count of 0 are hidden so no tile leads to an empty page.
  const propertyTypeCards = useMemo(() => {
    const managed = new Map(
      (home?.categories || [])
        .filter((category) => category.match?.field === 'propertyType' && category.match.value)
        .map((category) => [category.match.value, category]),
    );
    return PROPERTY_TYPES.map((type) => {
      const category = managed.get(type);
      const count = category ? Number(category.hotels) : null;
      const meta = PROPERTY_META[type] || {};
      return {
        type,
        name: category?.name || type,
        description: category?.description || meta.tagline || '',
        image: customerImageUrl(category?.image),
        count: Number.isFinite(count) ? count : null,
        Icon: meta.icon || Building2,
      };
    }).filter((card) => card.count !== 0);
  }, [home?.categories]);

  useEffect(() => {
    if (heroSlides.length < 2 || reducedMotion) return undefined;
    const timer = window.setInterval(() => {
      setHeroIndex((current) => (current + 1) % heroSlides.length);
    }, heroInterval);
    return () => window.clearInterval(timer);
  }, [heroSlides.length, heroInterval, reducedMotion]);
  useEffect(() => {
    setHeroIndex(0);
  }, [heroSlides.length]);

  const subscribe = async (event) => {
    event.preventDefault();
    setSubscribing(true);
    try {
      await publicApi.newsletter(email);
      toast.success('You’re on the list. Thank you!');
      setEmail('');
    } catch (err) {
      toast.error(extractError(err, 'We could not subscribe you right now.'));
    } finally {
      setSubscribing(false);
    }
  };

  const copyCode = async (code) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      toast.success(`Code ${code} copied`);
      window.setTimeout(() => setCopiedCode((current) => (current === code ? '' : current)), 2000);
    } catch {
      toast.error(`Could not copy. Your code is ${code}`);
    }
  };

  if (loading) return <PageLoader message="Finding your next favourite stay..." />;
  if (error) return <section className="wrap page-section"><ErrorState message={error} onRetry={loadHome} /></section>;

  const sectionContent = {
    hero: (
      <section
        className="home-hero"
        style={heroImage ? { '--hero-image': `url("${heroImage}")` } : undefined}
        aria-label="Featured hotel and destination photography"
      >
        <div className="wrap home-hero-content">
          <span className="hero-eyebrow"><Sparkles size={15} /> A better kind of getaway</span>
          <h1>{heroSlide?.title || 'Find Your Perfect Stay Across India'}</h1>
          <p>{heroSlide?.subtitle || 'Discover beautiful hotels, unforgettable destinations and stays that feel like home.'}</p>
          <HotelSearchForm destinations={destinations} />
          {destinations.length > 0 && (
            <div className="hero-popular" aria-label="Popular destinations">
              <span>Popular right now</span>
              {destinations.slice(0, 5).map((destination) => (
                <Link key={destination.id || destination.name} to={`/hotels?city=${encodeURIComponent(destination.key || destination.name)}`}>
                  <MapPin size={13} /> {destination.name}
                </Link>
              ))}
            </div>
          )}
          {heroSlide?.buttonText && <SafeAction className="hero-managed-action" href={heroSlide.linkUrl}>{heroSlide.buttonText}<ArrowRight size={16} /></SafeAction>}
        </div>
        {heroPhotoCredit && <p className="hero-photo-credit">
          Photo: <a href={heroPhotoCredit.source} target="_blank" rel="noreferrer">{heroPhotoCredit.artist}</a>
          {' · '}<a href={heroPhotoCredit.licenseUrl} target="_blank" rel="noreferrer">{heroPhotoCredit.license}</a>
        </p>}
        {heroSlides.length > 1 && (
          <div className="hero-slider-controls" role="group" aria-label="Hero image navigation">
            <button type="button" className="hero-slider-arrow" aria-label="Previous hero image" onClick={() => setHeroIndex((index) => (index - 1 + heroSlides.length) % heroSlides.length)}>
              <ArrowLeft size={17} />
            </button>
            {heroSlides.map((slide, index) => (
              <button
                type="button"
                key={slide.id || slide.image}
                className={index === heroIndex ? 'active' : ''}
                aria-label={`Show hero image ${index + 1}`}
                aria-current={index === heroIndex ? 'true' : undefined}
                onClick={() => setHeroIndex(index)}
              />
            ))}
            <button type="button" className="hero-slider-arrow" aria-label="Next hero image" onClick={() => setHeroIndex((index) => (index + 1) % heroSlides.length)}>
              <ArrowRight size={17} />
            </button>
          </div>
        )}
      </section>
    ),
    trust: (
      <section className="home-trust wrap" aria-label="Why book with us">
        {TRUST_ITEMS.map(({ icon: Icon, title, text }) => (
          <div className="home-trust-item" key={title}>
            <span className="home-trust-icon"><Icon size={20} /></span>
            <div><strong>{title}</strong><small>{text}</small></div>
          </div>
        ))}
      </section>
    ),
    destinations: destinations.length > 0 && (
      <section className="page-section wrap">
        <div className="section-heading">
          <div><span className="eyebrow">A little inspiration</span><h2>Places to begin</h2></div>
          <Link className="subtle-link" to="/hotels">Explore all stays <ArrowRight size={16} /></Link>
        </div>
        <div className="destination-grid">
          {destinations.slice(0, 8).map((destination, index) => {
            const image = customerImageUrl(destination.image);
            const hotelCount = Number(destination.hotels);
            const hasHotelCount = destination.hotels !== undefined
              && destination.hotels !== null
              && String(destination.hotels).trim() !== ''
              && Number.isFinite(hotelCount);
            return (
              <Link
                className={`destination-card ${image ? `destination-${index % 4}` : 'destination-text-card'}`}
                key={destination.id || destination.name}
                to={`/hotels?city=${encodeURIComponent(destination.key || destination.name)}`}
              >
                {image ? (
                  <>
                    <img src={image} alt="" loading="lazy" />
                    <span className="destination-overlay" />
                    <span className="destination-name">
                      {destination.name}
                      {hasHotelCount && <small>{hotelCount} {hotelCount === 1 ? 'place' : 'places'} to stay</small>}
                    </span>
                  </>
                ) : (
                  <span className="destination-text-content">
                    <span className="destination-text-pin"><MapPin size={16} /></span>
                    <span className="destination-text-name">{destination.name}</span>
                    {destination.description && <small className="destination-text-description">{destination.description}</small>}
                    {hasHotelCount && <small className="destination-text-count">{hotelCount} {hotelCount === 1 ? 'place' : 'places'} to stay</small>}
                    <span className="destination-text-action">Explore stays <ArrowRight size={14} /></span>
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      </section>
    ),
    propertyTypes: propertyTypeCards.length > 0 && (
      <section className="page-section section-wash">
        <div className="wrap">
          <div className="section-heading">
            <div><span className="eyebrow">Find your kind of stay</span><h2>Browse by property type</h2></div>
            <Link className="subtle-link" to="/hotels">Explore all stays <ArrowRight size={16} /></Link>
          </div>
          <div className="ptype-grid">
            {propertyTypeCards.map(({ type, name, description, image, count, Icon }) => (
              <Link className={`ptype-card ${image ? 'has-image' : ''}`} key={type} to={`/hotels?propertyType=${encodeURIComponent(type)}`}>
                {image && <img src={image} alt="" loading="lazy" />}
                <span className="ptype-top">
                  <span className="ptype-icon"><Icon size={21} /></span>
                  {count !== null && <span className="ptype-count">{count} {count === 1 ? 'stay' : 'stays'}</span>}
                </span>
                <span className="ptype-copy">
                  <strong>{name}</strong>
                  {description && <small>{description}</small>}
                </span>
                <span className="ptype-arrow" aria-hidden="true"><ArrowRight size={16} /></span>
              </Link>
            ))}
          </div>
        </div>
      </section>
    ),
    featuredHotels: featuredHotels.length > 0 && (
      <section className="page-section section-wash">
        <div className="wrap">
          <div className="section-heading">
            <div><span className="eyebrow">Chosen with care</span><h2>Stays to fall for</h2></div>
            <Link className="subtle-link" to="/hotels">See every stay <ArrowRight size={16} /></Link>
          </div>
          <div className="hotel-grid">
            {featuredHotels.slice(0, 6).map((hotel) => <HotelCard key={hotel.id || hotel.slug} hotel={hotel} />)}
          </div>
        </div>
      </section>
    ),
    offers: (offers.length > 0 || offerBanners.length > 0) ? (
      <section className="page-section wrap" aria-labelledby="offers-heading">
        <div className="section-heading">
          <div><span className="eyebrow">Current offers</span><h2 id="offers-heading">A little something extra</h2></div>
          <Link className="subtle-link" to="/offers">View all offers <ArrowRight size={16} /></Link>
        </div>
        {suppressedOffersCount > 0 && offers.length > 0 && (
          <p className="offers-suppressed-note" role="status">Some current offers are unavailable. Please check back soon.</p>
        )}
        {offerBanners.length > 0 && (
          <div className="home-promotion-grid">
            {offerBanners.map((banner) => {
              const image = customerImageUrl(banner.image);
              return (
                <article className="home-promotion-card" key={banner.id || banner.title}>
                  {image && <img src={image} alt="" loading="lazy" />}
                  <div><span className="eyebrow">{banner.placement === 'offer' ? 'Offer' : 'Promotion'}</span><h3>{banner.title}</h3>{banner.subtitle && <p>{banner.subtitle}</p>}
                    <SafeAction className="subtle-link" href={banner.linkUrl || '/offers'}>{banner.buttonText || 'Explore offer'} <ArrowRight size={15} /></SafeAction>
                  </div>
                </article>
              );
            })}
          </div>
        )}
        {offers.length > 0 ? (
          <div className="home-offers">
            <div className="home-offers-intro">
              <h3>Good stays. Better plans.</h3>
              <p>Pick a code, apply it at checkout and the discount is worked out for you.</p>
              <Link className="huw-btn" to="/offers">See all offers <ArrowRight size={16} /></Link>
            </div>
            <div className="home-offers-list">
              {offers.slice(0, 4).map((offer) => {
                const terms = offerTerms(offer);
                const code = offer.code;
                return (
                  <article className="offer-ticket" key={code || offer.id}>
                    <div className="offer-ticket-badge"><strong>{offerBadge(offer)}</strong></div>
                    <div className="offer-ticket-body">
                      <h3>{offer.title || code}</h3>
                      {offer.description && <p>{offer.description}</p>}
                      {terms.length > 0 && <ul>{terms.map((term) => <li key={term}>{term}</li>)}</ul>}
                      {code && (
                        <button type="button" className={`offer-code ${copiedCode === code ? 'copied' : ''}`} onClick={() => copyCode(code)} aria-label={`Copy code ${code}`}>
                          <span>{code}</span>
                          {copiedCode === code ? <><Check size={14} /> Copied</> : <><Copy size={14} /> Copy</>}
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        ) : offerBanners.length === 0 ? (
          <div className="offers-empty" role="status"><h3>No current offers are published</h3><p>Check back later for the latest offers.</p></div>
        ) : null}
      </section>
    ) : null,
    about: home?.about && (
      <section className="page-section wrap home-about-preview">
        <div><span className="eyebrow">About HotelUpWala</span><h2>{home.about.title}</h2><p>{home.about.content}</p><Link className="subtle-link" to="/about">Our story <ArrowRight size={16} /></Link></div>
        {customerImageUrl(home.about.image) && <img src={customerImageUrl(home.about.image)} alt="" loading="lazy" />}
      </section>
    ),
    newsletter: (
      <section className="newsletter-section home-newsletter wrap">
        <div><span className="eyebrow">Letters from the lovely places</span><h2>A little inspiration in your inbox.</h2><p>Be first to hear about new stays and special offers.</p></div>
        <form onSubmit={subscribe}><label className="sr-only" htmlFor="newsletter-email">Your email address</label><input id="newsletter-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Your email address" /><button className="huw-btn" disabled={subscribing}>{subscribing ? 'Joining…' : 'Keep me posted'}</button></form>
      </section>
    ),
  };

  return (
    <>
      {sectionLayout.filter((section) => section.visible).map((section) => (
        <Fragment key={section.key}>{sectionContent[section.key]}</Fragment>
      ))}
    </>
  );
}