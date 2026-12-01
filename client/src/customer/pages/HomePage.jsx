import { ArrowRight, Compass, ShieldCheck, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { publicApi } from '../../services/publicService.js';
import { extractError, resolveMediaUrl } from '../../utils/format.js';
import HotelCard from '../../components/ui/HotelCard.jsx';
import HotelSearchForm from '../../components/ui/HotelSearchForm.jsx';
import ErrorState from '../../components/ui/ErrorState.jsx';
import { PageLoader } from '../../components/ui/LoadingState.jsx';

export default function HomePage() {
  const [home, setHome] = useState(null);
  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [email, setEmail] = useState('');
  const [subscribing, setSubscribing] = useState(false);

  const loadHome = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [homeData, offerData] = await Promise.all([publicApi.home(), publicApi.offers().catch(() => [])]);
      setHome(homeData);
      setOffers(Array.isArray(offerData) ? offerData : []);
    } catch (err) {
      setError(extractError(err, 'We could not load our stays right now.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadHome(); }, [loadHome]);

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

  const featuredHotels = home?.featuredHotels || [];
  const destinations = home?.destinations || [];
  const categories = home?.categories || [];
  const heroBanner = home?.banners?.find((banner) => banner.placement === 'hero') || home?.banners?.[0];

  return (
    <>
      <section className="home-hero" style={heroBanner?.image?.url || heroBanner?.image ? { '--hero-image': `url("${resolveMediaUrl(heroBanner.image.url || heroBanner.image)}")` } : undefined}>
        <div className="home-hero-shade" />
        <div className="wrap home-hero-content">
          <span className="hero-eyebrow"><Sparkles size={15} /> A better kind of getaway</span>
          <h1>{heroBanner?.title || 'Find a stay that feels like yours.'}</h1>
          <p>{heroBanner?.subtitle || 'Thoughtfully chosen places. Warm hospitality. Your next story starts here.'}</p>
          <HotelSearchForm destinations={destinations} />
        </div>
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
          {destinations.slice(0, 8).map((destination, index) => (
            <Link className={`destination-card destination-${index % 4}`} key={destination.id || destination.name} to={`/hotels?city=${encodeURIComponent(destination.name)}`}>
              {destination.image && <img src={resolveMediaUrl(destination.image)} alt="" loading="lazy" />}
              <span className="destination-overlay" />
              <span className="destination-name">{destination.name}<small>{destination.hotels} places to stay</small></span>
            </Link>
          ))}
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

      {categories.length > 0 && <section className="page-section wrap">
        <div className="section-heading">
          <div><span className="eyebrow">Find your kind of place</span><h2>Browse by mood</h2></div>
        </div>
        <div className="category-grid">
          {categories.map((category) => (
            <Link className="category-tile" key={category.id || category.slug} to={`/hotels?category=${encodeURIComponent(category.slug)}`}>
              <span className="category-mark"><Sparkles size={18} /></span>
              <span><b>{category.name}</b><small>{category.hotels} stays</small></span>
              <ArrowRight size={17} />
            </Link>
          ))}
        </div>
      </section>}

      {offers.length > 0 && <section className="page-section wrap">
        <div className="offer-feature">
          <div><span className="eyebrow">A little something extra</span><h2>Good stays. Better plans.</h2><p>Explore current offers from HotelUpWala and make more room for the moments that matter.</p></div>
          <div className="offer-feature-list">
            {offers.slice(0, 2).map((offer) => <article key={offer.code}><span className="offer-icon">✳</span><div><h3>{offer.title || 'An offer for your next stay'}</h3><p>{offer.description}</p></div></article>)}
            <Link to="/offers" className="huw-btn">See current offers <ArrowRight size={16} /></Link>
          </div>
        </div>
      </section>}

      {home?.testimonials?.length > 0 && <section className="page-section section-wash">
        <div className="wrap">
          <div className="section-heading"><div><span className="eyebrow">Notes from the road</span><h2>Guest stories</h2></div></div>
          <div className="testimonial-grid">
            {home.testimonials.slice(0, 3).map((item) => <article className="testimonial-card" key={item.id}><span className="quote-mark">“</span><p>{item.comment}</p><div><b>{item.name || 'HotelUpWala guest'}</b><span>{'★'.repeat(Math.min(5, item.rating || 0))}</span></div></article>)}
          </div>
        </div>
      </section>}

      <section className="newsletter-section wrap">
        <div><span className="eyebrow">Letters from the lovely places</span><h2>A little inspiration in your inbox.</h2><p>Be first to hear about new stays and special offers.</p></div>
        <form onSubmit={subscribe}><label className="sr-only" htmlFor="newsletter-email">Your email address</label><input id="newsletter-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Your email address" /><button className="huw-btn" disabled={subscribing}>{subscribing ? 'Joining…' : 'Keep me posted'}</button></form>
      </section>
    </>
  );
}
