import { ArrowLeft, Search } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return <section className="not-found-page wrap">
    <span className="not-found-number">404</span>
    <span className="eyebrow">A wrong turn, perhaps</span>
    <h1>This page isn’t on the map.</h1>
    <p>Let’s get you back to somewhere lovely.</p>
    <div><Link className="huw-btn" to="/hotels"><Search size={16} /> Explore stays</Link><Link className="subtle-link" to="/"><ArrowLeft size={16} /> Back home</Link></div>
  </section>;
}
