import { ArrowUpRight, MapPin, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import { inr } from '../../utils/format.js';
import { customerImageUrl } from '../../customer/utils/media.js';

export default function HotelCard({ hotel }) {
  const id = hotel.slug || hotel.id || hotel._id;
  const image = customerImageUrl(hotel.image || hotel.images?.[0]);
  const price = hotel.pricePerNight ?? hotel.startingPrice;
  return (
    <article className="hotel-card">
      <Link to={`/hotels/${id}`} className={`hotel-card-image ${image ? '' : 'image-empty'}`} aria-label={`View ${hotel.hotelName}`}>
        {image ? <img src={image} alt={hotel.hotelName} loading="lazy" /> : <span className="image-monogram">HU</span>}
        {hotel.featured && <span className="image-badge">Guest favourite</span>}
      </Link>
      <div className="hotel-card-body">
        <div className="hotel-card-kicker">
          <span>{hotel.category?.name || hotel.propertyType || 'A considered stay'}</span>
          {Number(hotel.averageRating) > 0 && (
            <span className="rating"><Star size={14} fill="currentColor" /> {Number(hotel.averageRating).toFixed(1)}</span>
          )}
        </div>
        <h3><Link to={`/hotels/${id}`}>{hotel.hotelName}</Link></h3>
        <p className="hotel-location"><MapPin size={14} /> {[hotel.city, hotel.state].filter(Boolean).join(', ')}</p>
        {!!hotel.amenities?.length && <div className="hotel-tags">{hotel.amenities.slice(0, 3).map((tag) => <span key={typeof tag === 'string' ? tag : tag.name}>{typeof tag === 'string' ? tag : tag.name}</span>)}</div>}
        <div className="hotel-card-bottom">
          <div>
            {Number(price) > 0 ? <><span className="price">{inr(price)}</span><span className="price-caption"> / night{hotel.availabilityChecked ? ' · dates checked' : ''}</span></> : <span className="price-caption">See current rates</span>}
          </div>
          <Link className="card-arrow" to={`/hotels/${id}`} aria-label={`Explore ${hotel.hotelName}`}><ArrowUpRight size={19} /></Link>
        </div>
        {hotel.freeCancellation && <span className="cancellation-note">Free cancellation</span>}
      </div>
    </article>
  );
}
