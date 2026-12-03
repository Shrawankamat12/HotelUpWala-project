import { ArrowLeft, ArrowRight, Compass, ShieldCheck, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { publicApi } from '../../services/publicService.js';
import { extractError } from '../../utils/format.js';
import { customerImageUrl } from '../utils/media.js';
import { EDITORIAL_PHOTOS, getHeroImages } from '../utils/heroImages.js';
import HotelCard from '../../components/ui/HotelCard.jsx';
import HotelSearchForm from '../../components/ui/HotelSearchForm.jsx';
import ErrorState from '../../components/ui/ErrorState.jsx';
import { PageLoader } from '../../components/ui/LoadingState.jsx';
import { partitionOffers } from '../utils/offers.js';

export default function HomePage() {
  const [home, setHome] = useState(null);
  const [offers, setOffers] = useState([]);
  const [suppressedOffersCount, setSuppressedOffersCount] = useState(0);
  const [offersError, setOffersError] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [email, setEmail] = useState('');
  const [subscribing, setSubscribing] = useState(false);
  const [heroIndex, setHeroIndex] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);

  const loadHome = useCallback(async () => {
    setLoading(true);
    setError('');
    setOffersError('');
    try {
      const [homeData, offerResult] = await Promise.all([
        publicApi.home(),
        publicApi.offers().then(
          (data) => ({ data }),
          (err) => ({ error: extractError(err, 'Current offers are unavailable right now.') }),
        ),
      ]);
      setHome(homeData);
      const { visible, suppressedCount } = partitionOffers(offerResult.data);
      setOffers(visible);
      setSuppressedOffersCount(suppressedCount);
      setOffersError(offerResult.error || '');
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
  const heroImages = useMemo(() => getHeroImages(home), [home]);
  const heroImage = heroImages.length ? heroImages[heroIndex % heroImages.length] : '';
  const heroPhotoCredit = EDITORIAL_PHOTOS.find((photo) => photo.src === heroImage);

  useEffect(() => {
    if (heroImages.length < 2 || reducedMotion) return undefined;
    const timer = window.setInterval(() => {
      setHeroIndex((current) => (current + 1) % heroImages.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [heroImages.length, reducedMotion]);
  useEffect(() => {
    setHeroIndex(0);
  }, [heroImages.length]);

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

  return (
    <>
      <section
        className="home-hero"
        style={heroImage ? { '--hero-image': `url("${heroImage}")` } : undefined}
        aria-label="Featured hotel and destination photography"
      >
        <div className="wrap home-hero-content">
          <span className="hero-eyebrow"><Sparkles size={15} /> A better kind of getaway</span>
          <h1>Find Your Perfect Stay Across India</h1>
          <p>Discover beautiful hotels, unforgettable destinations and stays that feel like home.</p>
          <HotelSearchForm destinations={destinations} />
        </div>
        {heroPhotoCredit && <p className="hero-photo-credit">
          Photo: <a href={heroPhotoCredit.source} target="_blank" rel="noreferrer">{heroPhotoCredit.artist}</a>
          {' · '}<a href={heroPhotoCredit.licenseUrl} target="_blank" rel="noreferrer">{heroPhotoCredit.license}</a>
        </p>}
        {heroImages.length > 1 && (
          <div className="hero-slider-controls" role="group" aria-label="Hero image navigation">
            <button type="button" className="hero-slider-arrow" aria-label="Previous hero image" onClick={() => setHeroIndex((index) => (index - 1 + heroImages.length) % heroImages.length)}>
              <ArrowLeft size={17} />
            </button>
            {heroImages.map((image, index) => (
              <button
                type="button"
                key={image}
                className={index === heroIndex ? 'active' : ''}
                aria-label={`Show hero image ${index + 1}`}
                aria-current={index === heroIndex ? 'true' : undefined}
                onClick={() => setHeroIndex(index)}
              />
            ))}
            <button type="button" className="hero-slider-arrow" aria-label="Next hero image" onClick={() => setHeroIndex((index) => (index + 1) % heroImages.length)}>
              <ArrowRight size={17} />
            </button>
          </div>
        )}
      </section>

      <section className="home-trust-row wrap" aria-label="Why book with us">
        <div><ShieldCheck size={19} /><span>Trusted hotel partners</span></div>
        <div><Compass size={19} /><span>Stays worth the journey</span></div>
        <div><Sparkles size={19} /><span>Thoughtful from search to stay</span></div>
      </section>

      {destinations.length > 0 && <section className="page-section wrap">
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
                to={`/hotels?city=${encodeURIComponent(destination.name)}`}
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
                    {hasHotelCount && <small className="destination-text-count">{hotelCount} {hotelCount === 1 ? 'place' : 'places'} to stay</small>}
                    <span className="destination-text-action">Explore stays <ArrowRight size={14} /></span>
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      </section>}

      {featuredHotels.length > 0 && <section className="page-section section-wash">
        <div className="wrap">
          <div className="section-heading">
            <div><span className="eyebrow">Chosen with care</span><h2>Stays to fall for</h2></div>
            <Link className="subtle-link" to="/hotels">See every stay <ArrowRight size={16} /></Link>
          </div>
          <div className="hotel-grid">
            {featuredHotels.slice(0, 6).map((hotel) => <HotelCard key={hotel.id || hotel.slug} hotel={hotel} />)}
          </div>
        </div>
      </section>}

      <section className="page-section wrap" aria-labelledby="offers-heading">
        <div className="section-heading">
          <div><span className="eyebrow">Current offers</span><h2 id="offers-heading">A little something extra</h2></div>
          <Link className="subtle-link" to="/offers">View all offers <ArrowRight size={16} /></Link>
        </div>
        {suppressedOffersCount > 0 && offers.length > 0 && (
          <p className="offers-suppressed-note" role="status">
            Some current offers are unavailable. Please check back soon.
          </p>
        )}
        {offersError ? (
          <div className="offers-empty" role="alert">
            <h3>Offers are unavailable right now</h3>
            <p>{offersError}</p>
            <Link className="subtle-link" to="/offers">Try the offers page <ArrowRight size={16} /></Link>
          </div>
        ) : offers.length > 0 ? (
          <div className="offer-feature">
            <div><span className="eyebrow">Published by HotelUpWala</span><h2>Good stays. Better plans.</h2><p>Explore the offers currently available from HotelUpWala.</p></div>
            <div className="offer-feature-list">
              {offers.slice(0, 2).map((offer) => <article key={offer.code || offer.id}><span className="offer-icon">✳</span><div><h3>{offer.title || 'A stay offer'}</h3>{offer.description && <p>{offer.description}</p>}</div></article>)}
              <Link className="huw-btn line" to="/hotels">Explore Hotels <ArrowRight size={16} /></Link>
            </div>
          </div>
        ) : suppressedOffersCount > 0 ? (
          <div className="offers-empty" role="status">
            <h3>No offers to show right now</h3>
            <p>Please check back soon for the latest offers.</p>
            <Link className="subtle-link" to="/hotels">Explore Hotels <ArrowRight size={16} /></Link>
          </div>
        ) : (
          <div className="offers-empty" role="status">
            <h3>No current offers are published</h3>
            <p>Check back later for offers from HotelUpWala.</p>
          </div>
        )}
      </section>

      <section className="newsletter-section wrap">
        <div><span className="eyebrow">Letters from the lovely places</span><h2>A little inspiration in your inbox.</h2><p>Be first to hear about new stays and special offers.</p></div>
        <form onSubmit={subscribe}><label className="sr-only" htmlFor="newsletter-email">Your email address</label><input id="newsletter-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Your email address" /><button className="huw-btn" disabled={subscribing}>{subscribing ? 'Joining…' : 'Keep me posted'}</button></form>
      </section>
    </>
  );
}
