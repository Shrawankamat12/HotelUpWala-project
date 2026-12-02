import { useEffect, useState } from 'react';
import { ArrowUp, Bell, ChevronDown, Heart, LogOut, Menu, MessageSquare, Star, Ticket, UserRound, X } from 'lucide-react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext.jsx';
import BrandLogo from '../../components/ui/BrandLogo.jsx';
import NotificationBell from '../../components/ui/NotificationBell.jsx';
import { VENDOR_PORTAL_URL } from '../../utils/constants.js';

const navItems = [
  ['/', 'Home'],
  ['/hotels', 'Hotels'],
  ['/offers', 'Offers'],
  ['/about', 'About'],
  ['/contact', 'Contact'],
];

const popularCities = ['Delhi', 'Goa', 'Mumbai', 'Jaipur', 'Manali', 'Shimla', 'Agra', 'Bengaluru'];

export default function PublicLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [ddOpen, setDdOpen] = useState(false);
  const auth = useAuth('customer');
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!auth.initialized && !auth.loading) auth.ensureSession();
  }, [auth]);

  useEffect(() => {
    setMenuOpen(false);
    setDdOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        setDdOpen(false);
      }
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, []);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [menuOpen]);

  const signOut = async () => {
    setDdOpen(false);
    setMenuOpen(false);
    await auth.logout();
    toast.success('You have signed out.');
    navigate('/', { replace: true });
  };

  return (
    <>
      <div className="topbar">
        <div className="wrap topbar-inner">
          <span>Discover stays. Book comfort. Travel better.</span>
          <span>Thoughtful stays, across India</span>
        </div>
      </div>
      <header className="huw-header">
        <div className="wrap nav">
          <BrandLogo />
          <button
            type="button"
            className="burger"
            aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
            aria-expanded={menuOpen}
            aria-controls="customer-navigation"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X size={23} /> : <Menu size={23} />}
          </button>
          <nav id="customer-navigation" className={`huw-nav ${menuOpen ? 'open' : ''}`} aria-label="Main navigation">
            <div className="links">
              {navItems.map(([to, label]) => (
                <NavLink key={to} to={to} end={to === '/'} onClick={() => setMenuOpen(false)}>
                  {label}
                </NavLink>
              ))}
              {auth.isAuthenticated && (
                <>
                  <NavLink to="/bookings" onClick={() => setMenuOpen(false)}>
                    My Bookings
                  </NavLink>
                  <NavLink to="/wishlist" onClick={() => setMenuOpen(false)}>
                    Wishlist
                  </NavLink>
                </>
              )}
            </div>
            <div className="acts">
              <a className="huw-btn navy sm" href={`${VENDOR_PORTAL_URL}/vendor/register`} onClick={() => setMenuOpen(false)}>
                List Your Property
              </a>
              {auth.isAuthenticated ? (
                <>
                  <NotificationBell audience="customer" viewAllPath="/notifications" />
                  <div className="dd">
                    <button
                      type="button"
                      className="av"
                      onClick={() => setDdOpen((o) => !o)}
                      aria-expanded={ddOpen}
                      aria-haspopup="menu"
                      aria-label="Open account menu"
                    >
                      <span className="avc">
                        {auth.user?.name?.slice(0, 1)?.toUpperCase() || 'G'}
                      </span>
                      <span>{auth.user?.name?.split(' ')[0] || 'Account'}</span>
                      <ChevronDown size={14} />
                    </button>
                    {ddOpen && (
                      <>
                        <div className="fixed inset-0 z-40" onClick={() => setDdOpen(false)} />
                        <div className="dd-m" onClick={() => { setDdOpen(false); setMenuOpen(false); }}>
                          <Link to="/account"><UserRound size={15} /> Account Overview</Link>
                          <Link to="/profile"><UserRound size={15} /> Edit Profile</Link>
                          <Link to="/bookings"><Ticket size={15} /> My Bookings</Link>
                          <Link to="/wishlist"><Heart size={15} /> Wishlist</Link>
                          <Link to="/reviews"><Star size={15} /> My Reviews</Link>
                          <Link to="/notifications"><Bell size={15} /> Notifications</Link>
                          <Link to="/support"><MessageSquare size={15} /> Support</Link>
                          <button type="button" onClick={signOut}>
                            <LogOut size={15} /> Logout
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <Link className="huw-btn line sm" to="/login" onClick={() => setMenuOpen(false)}>
                    Login
                  </Link>
                  <Link className="huw-btn sm" to="/register" onClick={() => setMenuOpen(false)}>
                    Register
                  </Link>
                </>
              )}
            </div>
          </nav>
          {menuOpen && (
            <button
              type="button"
              className="nav-backdrop"
              aria-label="Close navigation"
              onClick={() => setMenuOpen(false)}
            />
          )}
        </div>
      </header>
      <main id="main-content">
        <Outlet />
      </main>
      <footer className="huw-footer" aria-label="HotelUpWala footer">
        <div className="ft-cta">
          <div className="wrap ft-cta-inner">
            <div>
              <span className="eyebrow">For hotel partners</span>
              <h3>Own a hotel? List it on HotelUpWala</h3>
            </div>
            <a href={`${VENDOR_PORTAL_URL}/vendor/register`} className="huw-btn navy">
              List Your Property
            </a>
          </div>
        </div>
        <div className="wrap footer-grid">
          <div className="footer-brand">
            <BrandLogo />
            <p>A marketplace of trusted hotel partners across India, with transparent prices and easy booking.</p>
          </div>
          <nav className="footer-links" aria-labelledby="footer-explore">
            <h4 id="footer-explore">Explore</h4>
            <Link to="/hotels">Hotels</Link>
            <Link to="/offers">Offers</Link>
            <Link to="/about">About Us</Link>
            <Link to="/bookings">My Bookings</Link>
            <Link to="/wishlist">Wishlist</Link>
          </nav>
          <nav className="footer-links" aria-labelledby="footer-cities">
            <h4 id="footer-cities">Popular Cities</h4>
            {popularCities.slice(0, 6).map((city) => (
              <Link key={city} to={`/hotels?city=${encodeURIComponent(city)}`}>
                Hotels in {city}
              </Link>
            ))}
          </nav>
          <nav className="footer-links" aria-labelledby="footer-support">
            <h4 id="footer-support">Support &amp; Legal</h4>
            <Link to="/contact">Contact Us</Link>
            <Link to="/faq">FAQs</Link>
            <Link to="/privacy-policy">Privacy Policy</Link>
            <Link to="/terms-conditions">Terms &amp; Conditions</Link>
            <Link to="/cancellation-policy">Cancellation Policy</Link>
          </nav>
        </div>
        <div className="footer-bottom">
          <div className="wrap footer-bottom-inner">
            <span>© {new Date().getFullYear()} HotelUpWala</span>
            <span>Discover Stays. Book Comfort. Travel Better.</span>
            <button
              type="button"
              className="back-top"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            >
              Back to top <ArrowUp size={15} />
            </button>
          </div>
        </div>
      </footer>
    </>
  );
}
