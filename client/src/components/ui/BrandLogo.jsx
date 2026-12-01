import { Link } from 'react-router-dom';
import BrandMark from './BrandMark.jsx';

export default function BrandLogo({ to = '/' }) {
  return (
    <Link to={to} className="logo" aria-label="HotelUpWala home">
      <BrandMark className="brand-logo-image" alt="HotelUpWala - Your Travel Stay Partner" />
    </Link>
  );
}
