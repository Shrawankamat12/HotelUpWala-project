import { ArrowRight, Car, Coffee, Dumbbell, MapPin, ShieldCheck, Sparkles, Star, Utensils, Waves, Wifi } from 'lucide-react';
import { Link } from 'react-router-dom';
import { inr } from '../../utils/format.js';
import { customerImageUrl } from '../../customer/utils/media.js';

function facilityIcon(label) {
  const text = String(label || '').toLowerCase();
  if (text.includes('wi-fi') || text.includes('wifi')) return Wifi;
  if (text.includes('park')) return Car;
  if (text.includes('breakfast') || text.includes('coffee')) return Coffee;
  if (text.includes('restaurant') || text.includes('dining')) return Utensils;
  if (text.includes('pool') || text.includes('swim')) return Waves;
  if (text.includes('gym') || text.includes('fit')) return Dumbbell;
  if (text.includes('spa') || text.includes('wellness')) return Sparkles;
  return ShieldCheck;
}

export default function HotelCard({ hotel, searchParams = '' }) {
  const id = hotel.slug || hotel.id || hotel._id;
  const hotelUrl = `/hotels/${id}${searchParams ? `?${searchParams}` : ''}`;
  const image = customerImageUrl(hotel.image || hotel.images?.[0]);
  const price = hotel.pricePerNight ?? hotel.startingPrice;
  const rating = Number(hotel.averageRating);
  const hasRating = Number.isFinite(rating) && rating > 0;
  const locationText = [hotel.locality, hotel.city, hotel.state].filter(Boolean).slice(0, 2).join(', ');
  const facilities = (hotel.amenities?.length ? hotel.amenities : hotel.facilities || [])
    .map((item) => (typeof item === 'string' ? item : item?.name))
    .filter(Boolean)
    .slice(0, 4);

  return (
    <article className="hotel-card huw-hotel-card">
      <Link to={hotelUrl} className={`hotel-card-image ${image ? '' : 'image-empty'}`} aria-label={`View ${hotel.hotelName}`}>
        {image ? <img src={image} alt={hotel.hotelName} loading="lazy" /> : <span className="image-monogram">HU</span>}
        {hasRating && (
          <span className="hotel-rating-badge" aria-label={`Rated ${rating.toFixed(1)}`}>
            {rating.toFixed(1)} <Star size={12} fill="currentColor" />
          </span>
        )}
        {hotel.featured && <span className="image-badge">Featured</span>}
      </Link>

      <div className="hotel-card-body">
        <div className="hotel-card-title-row">
          <h3><Link to={hotelUrl}>{hotel.hotelName}</Link></h3>
          <div className="hotel-card-price">
            {Number(price) > 0 ? (
              <>
                <span className="price">{inr(price)}</span>
                <span className="price-caption">/night</span>
              </>
            ) : (
              <span className="price-caption">Check rates</span>
            )}
          </div>
        </div>

        <p className="hotel-location">
          <MapPin size={13} /> <span>{locationText || 'India'}</span>
        </p>

        {hotel.freeCancellation && (
          <span className="cancellation-note">Free cancellation available</span>
        )}

        <div className="hotel-card-bottom">
          <div className="hotel-facilities-icons" aria-label="Facilities">
            {facilities.map((fac) => {
              const Icon = facilityIcon(fac);
              return (
                <span className="facility-pill" key={fac} title={fac}>
                  <Icon size={13} />
                  <span>{fac}</span>
                </span>
              );
            })}
          </div>
          <Link className="book-now-btn" to={hotelUrl}>
            <span>Book Now</span> <ArrowRight size={14} />
          </Link>
        </div>
      </div>
    </article>
  );
}
