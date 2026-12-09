import { Link } from 'react-router-dom';
import BrandMark from './BrandMark.jsx';

export default function BrandLogo({ to = '/', variant = 'header' }) {
  return (
    <Link to={to} className={`logo logo-${variant}`} aria-label="HotelUpWala home">
      <BrandMark className="brand-logo-image" alt="HotelUpWala logo" />
      <span className="brand-wordmark">
        <span className="brand-wordmark-name">
          Hotel<b>UpWala</b><sup>®</sup>
        </span>
        <small className="brand-wordmark-tagline">Your Hotel. Your Business. More Bookings.</small>
      </span>
    </Link>
  );
}
