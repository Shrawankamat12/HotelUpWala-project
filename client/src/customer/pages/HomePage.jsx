import { ArrowLeft, ArrowRight, Compass, ShieldCheck, Sparkles } from 'lucide-react';
import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { publicApi } from '../../services/publicService.js';
import { extractError } from '../../utils/format.js';
import { customerImageUrl } from '../utils/media.js';
import { DEFAULT_HERO_INTERVAL, getHeroSlides } from '../utils/heroImages.js';
import { getHomepageSectionLayout } from '../utils/homepageSections.js';
import HotelCard from '../../components/ui/HotelCard.jsx';
import HotelSearchForm from '../../components/ui/HotelSearchForm.jsx';
import ErrorState from '../../components/ui/ErrorState.jsx';
import { PageLoader } from '../../components/ui/LoadingState.jsx';
import { partitionOffers } from '../utils/offers.js';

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
  const propertyTypes = (home?.categories || []).filter((category) => category.match?.field === 'propertyType' && category.match.value);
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
      <section className="home-trust-row wrap" aria-label="Why book with us">
        <div><ShieldCheck size={19} /><span>Trusted hotel partners</span></div>
        <div><Compass size={19} /><span>Stays worth the journey</span></div>
        <div><Sparkles size={19} /><span>Thoughtful from search to stay</span></div>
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
                    <span className="destination-text-kicker">Destination</span>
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
    propertyTypes: propertyTypes.length > 0 && (
      <section className="page-section section-wash">
        <div className="wrap">
          <div className="section-heading">
            <div><span className="eyebrow">Find your kind of stay</span><h2>Browse by property type</h2></div>
            <Link className="subtle-link" to="/hotels">Explore all stays <ArrowRight size={16} /></Link>
          </div>
          <div className="property-type-grid">
            {propertyTypes.map((category) => {
              const image = customerImageUrl(category.image);
              return (
                <Link className="property-type-card" key={category.id || category.slug} to={`/hotels?propertyType=${encodeURIComponent(category.match.value)}`}>
                  {image && <img src={image} alt="" loading="lazy" />}
                  <span className="property-type-card-copy">
                    <strong>{category.name}</strong>
                    {category.description && <small>{category.description}</small>}
                    <small>{category.hotels} {category.hotels === 1 ? 'stay' : 'stays'}</small>
                  </span>
                </Link>
              );
            })}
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
          <div className="offer-feature">
            <div><span className="eyebrow">Published offers</span><h2>Good stays. Better plans.</h2><p>Explore the current coupon offers published by HotelUpWala.</p></div>
            <div className="offer-feature-list">
              {offers.slice(0, 2).map((offer) => <article key={offer.code || offer.id}><span className="offer-icon">✳</span><div><h3>{offer.title || offer.code}</h3>{offer.description && <p>{offer.description}</p>}</div></article>)}
              <Link className="huw-btn line" to="/offers">View offers <ArrowRight size={16} /></Link>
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
      <section className="newsletter-section wrap">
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
