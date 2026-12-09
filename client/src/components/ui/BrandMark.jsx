// import hotelUpWalaLogo from '../../assets/hotelupwala-logo.webp';
import hotelUpWalaLogo from '../../assets/hotelupwala-logo.webp';

export default function BrandMark({ className, alt = 'HotelUpWala logo' }) {
  return <img className={`brand-mark-image ${className || ''}`.trim()} src={hotelUpWalaLogo} alt={alt} />;
}
