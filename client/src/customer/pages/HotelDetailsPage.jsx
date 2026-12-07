import { ArrowLeft, Check, Clock3, Heart, MapPin, ShieldCheck, Star } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { publicApi } from '../../services/publicService.js';
import { customerService } from '../../services/customerService.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { addDays, extractError, inr, todayISO } from '../../utils/format.js';
import { customerImageUrl } from '../utils/media.js';
import ErrorState from '../../components/ui/ErrorState.jsx';
import { PageLoader } from '../../components/ui/LoadingState.jsx';
import StarRating from '../../components/ui/StarRating.jsx';
import HotelGallery from '../components/HotelGallery.jsx';
import NearbyPlaces from '../components/NearbyPlaces.jsx';

export default function HotelDetailPage() {
  const { idOrSlug } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const auth = useAuth('customer');
  const [hotel, setHotel] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [wishlisted, setWishlisted] = useState(false);
  const [wishlistBusy, setWishlistBusy] = useState(false);
  const searchKey = searchParams.toString();
  const detailParams = useMemo(() => {
    const currentParams = new URLSearchParams(searchKey);
    return Object.fromEntries(
      ['checkIn', 'checkOut', 'adults', 'children', 'rooms']
        .filter((key) => currentParams.has(key))
        .map((key) => [key, currentParams.get(key)])
    );
  }, [searchKey]);
  const [stayForm, setStayForm] = useState({
    checkIn: searchParams.get('checkIn') || '',
    checkOut: searchParams.get('checkOut') || '',
    adults: searchParams.get('adults') || '2',
    children: searchParams.get('children') || '0',
    rooms: searchParams.get('rooms') || '1',
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [hotelData, reviewData] = await Promise.all([
        publicApi.hotelDetails(idOrSlug, detailParams),
        publicApi.hotelReviews(idOrSlug, { page: 1, limit: 6 }).catch(() => ({ data: [] })),
      ]);
      setHotel(hotelData);
      setReviews(reviewData.data || []);
    } catch (err) {
      setError(extractError(err, 'This stay could not be found.'));
    } finally {
      setLoading(false);
    }
  }, [detailParams, idOrSlug]);

  useEffect(() => {
    setStayForm((current) => ({ ...current, ...detailParams }));
    load();
  }, [detailParams, idOrSlug, load]);

  useEffect(() => {
    const hotelId = hotel?.id || hotel?._id;
    if (!auth.isAuthenticated || !hotelId) {
      setWishlisted(false);
      return;
    }
    customerService.wishlistIds()
      .then((ids) => setWishlisted(ids.some((id) => String(id) === String(hotelId))))
      .catch(() => setWishlisted(false));
  }, [auth.isAuthenticated, hotel]);

  const toggleWishlist = async () => {
    if (!auth.isAuthenticated) {
      navigate('/login');
      return;
    }
    const hotelId = hotel?.id || hotel?._id;
    if (!hotelId || wishlistBusy) return;
    setWishlistBusy(true);
    try {
      if (wishlisted) await customerService.removeWishlist(hotelId);
      else await customerService.addWishlist(hotelId);
      setWishlisted(!wishlisted);
      toast.success(wishlisted ? 'Removed from your wishlist.' : 'Saved to your wishlist.');
    } catch (err) {
      toast.error(extractError(err, 'Could not update your wishlist.'));
    } finally {
      setWishlistBusy(false);
    }
  };

  const checkAvailability = (event) => {
    event.preventDefault();
    if (!stayForm.checkIn || !stayForm.checkOut || stayForm.checkOut <= stayForm.checkIn) {
      toast.error('Choose valid check-in and check-out dates to check availability.');
      return;
    }
    const params = new URLSearchParams(stayForm);
    navigate(`/hotels/${idOrSlug}?${params.toString()}`);
  };

  if (loading) return <PageLoader message="Opening the details of this stay..." />;
  if (error) return <section className="wrap page-section"><Link className="subtle-link" to="/hotels"><ArrowLeft size={16} /> Back to stays</Link><ErrorState message={error} onRetry={load} /></section>;

  const images = (hotel.images || []).map(customerImageUrl).filter(Boolean);
  const address = hotel.address ? [hotel.address.line1, hotel.address.line2, hotel.address.locality, hotel.city, hotel.state, hotel.postalCode].filter(Boolean).join(', ') : [hotel.city, hotel.state].filter(Boolean).join(', ');

  return (
    <article className="page-section wrap detail-page">
      <Link className="subtle-link detail-back" to="/hotels"><ArrowLeft size={16} /> All stays</Link>
      <div className="detail-heading">
        <div><span className="eyebrow">{hotel.category?.name || hotel.propertyType || 'HotelUpWala stay'}</span><h1>{hotel.hotelName}</h1>
          <p><MapPin size={16} /> {address || 'Location details coming soon'} {hotel.starRating > 0 && <><span className="detail-dot">·</span><StarRating count={hotel.starRating} /></>}</p>
        </div>
        <div className="detail-rating">
          {hotel.averageRating > 0 && <><b><Star size={16} fill="currentColor" /> {Number(hotel.averageRating).toFixed(1)}</b><span>{hotel.totalReviews || 0} guest reviews</span></>}
          <button type="button" className={`huw-btn line sm hotel-wishlist-button ${wishlisted ? 'on' : ''}`} onClick={toggleWishlist} disabled={wishlistBusy}>
            <Heart size={15} fill={wishlisted ? 'currentColor' : 'none'} /> {wishlisted ? 'Saved' : 'Save stay'}
          </button>
        </div>
      </div>
      <HotelGallery images={images} hotelName={hotel.hotelName} />
      {typeof hotel.latitude === 'number' && typeof hotel.longitude === 'number' && (
        <section className="detail-location-after-gallery detail-location-section">
          <div className="location-copy">
            <span className="eyebrow">Explore the Location</span>
            <h2>Find your way here</h2>
            <p><MapPin size={16} /> {address || 'Location details coming soon'}</p>
            <div className="location-coordinates">
              <span>Latitude {hotel.latitude.toFixed(6)}</span>
              <span>Longitude {hotel.longitude.toFixed(6)}</span>
            </div>
            <div className="location-actions">
              <a className="huw-btn sm" href={`https://www.google.com/maps/search/?api=1&query=${hotel.latitude},${hotel.longitude}`} target="_blank" rel="noopener noreferrer">Open in Google Maps</a>
              <a className="huw-btn line sm" href={`https://www.openstreetmap.org/?mlat=${hotel.latitude}&mlon=${hotel.longitude}#map=15/${hotel.latitude}/${hotel.longitude}`} target="_blank" rel="noopener noreferrer">Open in OpenStreetMap</a>
              <a className="location-directions" href={`https://www.google.com/maps/dir/?api=1&destination=${hotel.latitude},${hotel.longitude}`} target="_blank" rel="noopener noreferrer">Get Directions</a>
            </div>
          </div>
          <iframe
            className="property-location-map"
            title={`Map location for ${hotel.hotelName}`}
            src={`https://www.openstreetmap.org/export/embed.html?bbox=${hotel.longitude - 0.018},${hotel.latitude - 0.012},${hotel.longitude + 0.018},${hotel.latitude + 0.012}&layer=mapnik&marker=${hotel.latitude},${hotel.longitude}`}
            loading="lazy"
          />
        </section>
      )}
      <NearbyPlaces
        latitude={hotel.latitude}
        longitude={hotel.longitude}
        hotelName={hotel.hotelName}
      />
      <div className="detail-columns">
        <div className="detail-main">
          {hotel.description && <section className="detail-section"><span className="eyebrow">A little about this place</span><h2>Make yourself at home.</h2><p className="detail-description">{hotel.description}</p></section>}
          {hotel.highlights?.length > 0 && <section className="detail-section"><h2>Good to know</h2><div className="highlight-grid">{hotel.highlights.map((highlight) => <span key={highlight}><Check size={16} /> {highlight}</span>)}</div></section>}
          {hotel.amenities?.length > 0 && <section className="detail-section"><h2>What this stay offers</h2><div className="amenity-grid">{hotel.amenities.map((amenity) => <span key={amenity.id || amenity.slug || amenity.name}><ShieldCheck size={17} /> {amenity.name || amenity}</span>)}</div></section>}
          {hotel.rooms?.length > 0 && <section className="detail-section"><span className="eyebrow">Room to settle in</span><h2>Choose your room</h2><div className="room-list">
            {hotel.rooms.map((room) => <article className="room-card" key={room.id}>
              {room.images?.[0] && <img className="room-card-image" src={customerImageUrl(room.images[0])} alt={`${room.roomName} at ${hotel.hotelName}`} />}
              <div className="room-card-copy"><h3>{room.roomName}</h3>{room.roomDescription && <p>{room.roomDescription}</p>}
                <div className="room-meta">{room.bedType && <span>{room.bedType}</span>}{room.maxGuests && <span>Up to {room.maxGuests} guests</span>}{room.roomSize && <span>{room.roomSize}</span>}{room.mealPlan && <span>{room.mealPlan.replace(/_/g, ' ')}</span>}</div>
                {room.amenities?.length > 0 && <p className="room-amenities">{room.amenities.join(' · ')}</p>}
              </div>
              <div className="room-price">{room.pricePerNight || room.basePrice ? <><b>{inr(room.pricePerNight ?? room.basePrice)}</b><small>per night</small></> : <span>Check dates for price</span>}
                {room.available === false && <small className="unavailable">Unavailable for these dates</small>}
                {room.available === true && <small className="available">{room.roomsLeft} rooms left</small>}
                <Link
                  className="huw-btn sm"
                  to={`/hotels/${idOrSlug}/rooms?${new URLSearchParams(stayForm).toString()}`}
                  aria-label={`Choose a room at ${hotel.hotelName}`}
                >
                  Choose a room
                </Link>
              </div>
            </article>)}
          </div></section>}
          <section className="detail-section"><span className="eyebrow">The little details</span><h2>Before you arrive</h2><div className="check-times">
            <p><Clock3 size={17} /> Check in <b>{hotel.checkInTime || 'See hotel confirmation'}</b></p>
            <p><Clock3 size={17} /> Check out <b>{hotel.checkOutTime || 'See hotel confirmation'}</b></p>
            {hotel.cancellationPolicy?.description && <p><ShieldCheck size={17} /> {hotel.cancellationPolicy.description}</p>}
            {hotel.policies?.childPolicy && <p>{hotel.policies.childPolicy}</p>}
            <p>Government-issued photo ID required at check-in · {hotel.policies?.petsAllowed ? 'Pets allowed' : 'Pets not allowed'} · {hotel.policies?.smokingAllowed ? 'Smoking allowed' : 'Non-smoking property'}</p>
          </div></section>
          {reviews.length > 0 && <section className="detail-section"><span className="eyebrow">Words from guests</span><h2>Reviews</h2><div className="review-grid">
            {reviews.map((review) => <article className="review-card" key={review.id}><StarRating count={review.rating} /><h3>{review.title || 'A guest’s experience'}</h3><p>{review.comment}</p><small>{review.author?.name || 'HotelUpWala guest'}{review.verifiedStay ? ' · Verified stay' : ''}</small></article>)}
          </div></section>}
        </div>
        <aside className="stay-aside">
          <div className="stay-price-card"><span className="eyebrow">Your next stay</span>{Number(hotel.startingPrice) > 0 ? <p className="price">{inr(hotel.startingPrice)}<small> / night</small></p> : <p className="rate-unavailable">Choose dates to view available rates.</p>}
            {hotel.instantBooking && <span className="instant-note"><Check size={14} /> Instant booking available</span>}
            <form className="availability-form" onSubmit={checkAvailability}>
              <label>Check in<input type="date" min={todayISO()} value={stayForm.checkIn} onChange={(event) => setStayForm((current) => ({ ...current, checkIn: event.target.value }))} /></label>
              <label>Check out<input type="date" min={stayForm.checkIn || addDays(1)} value={stayForm.checkOut} onChange={(event) => setStayForm((current) => ({ ...current, checkOut: event.target.value }))} /></label>
              <div className="availability-selects">
                <label>Guests<select value={stayForm.adults} onChange={(event) => setStayForm((current) => ({ ...current, adults: event.target.value }))}>{[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n} adult{n > 1 ? 's' : ''}</option>)}</select></label>
                <label>Rooms<select value={stayForm.rooms} onChange={(event) => setStayForm((current) => ({ ...current, rooms: event.target.value }))}>{[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}</select></label>
                <label>Children<select value={stayForm.children} onChange={(event) => setStayForm((current) => ({ ...current, children: event.target.value }))}>{[0, 1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}</option>)}</select></label>
              </div>
              <button className="huw-btn" type="submit">Check availability</button>
            </form>
          </div>
          {hotel.managedBy?.businessName && <div className="managed-card"><small>Hosted by</small><h3>{hotel.managedBy.businessName}</h3>{hotel.managedBy.about && <p>{hotel.managedBy.about}</p>}</div>}
        </aside>
      </div>
    </article>
  );
}
