import { useEffect, useRef, useState } from 'react';
import { ArrowUp, Bell, ChevronDown, Heart, LogOut, Menu, Ticket, UserRound, X } from 'lucide-react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext.jsx';
import BrandLogo from '../../components/ui/BrandLogo.jsx';
import NotificationBell from '../../components/ui/NotificationBell.jsx';
import { VENDOR_PORTAL_URL } from '../../utils/constants.js';
import { PROPERTY_TYPES } from '../../utils/constants.js';
import { publicApi } from '../../services/publicService.js';
import { resolveMediaUrl } from '../../utils/format.js';

const navItems = [
  ['/', 'Home'],
  ['/hotels', 'Hotels'],
];

export default function PublicLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [ddOpen, setDdOpen] = useState(false);
  const [propertyOpen, setPropertyOpen] = useState(false);
  const [destinations, setDestinations] = useState([]);
  const propertyToggleRef = useRef(null);
  const propertyNavRef = useRef(null);
  const profileMenuRef = useRef(null);
  const menuToggleRef = useRef(null);
  const auth = useAuth('customer');
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!auth.initialized && !auth.loading) auth.ensureSession();
  }, [auth]);

  useEffect(() => {
    let active = true;
    publicApi.cities()
      .then((cities) => {
        if (active) setDestinations(Array.isArray(cities)
          ? cities.filter((city) => city.popular && city.name && Number(city.hotels) > 0)
          : []);
      })
      .catch(() => {
        if (active) setDestinations([]);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    setMenuOpen(false);
    setDdOpen(false);
    setPropertyOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') {
        setDdOpen(false);
        if (propertyOpen) {
          setPropertyOpen(false);
          propertyToggleRef.current?.focus();
        } else if (menuOpen) {
          setMenuOpen(false);
          menuToggleRef.current?.focus();
        }
      }
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [menuOpen, propertyOpen]);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [menuOpen]);

  useEffect(() => {
    const closeOutside = (event) => {
      if (propertyOpen && !propertyNavRef.current?.contains(event.target)) {
        setPropertyOpen(false);
      }
      if (ddOpen && !profileMenuRef.current?.contains(event.target)) {
        setDdOpen(false);
      }
    };
    document.addEventListener('mousedown', closeOutside);
    return () => document.removeEventListener('mousedown', closeOutside);
  }, [propertyOpen, ddOpen]);

  const signOut = async () => {
    setDdOpen(false);
    setMenuOpen(false);
    await auth.logout();
    toast.success('You have signed out.');
    navigate('/', { replace: true });
  };

  const profileImageUrl = resolveMediaUrl(auth.user?.profileImage?.url);
  const firstName = typeof auth.user?.name === 'string'
    ? auth.user.name.trim().split(/\s+/)[0]
    : '';
  const profileInitial = firstName
    ? firstName.slice(0, 1).toUpperCase()
    : '';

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
          <div className="mobile-nav-actions" aria-label="Quick account actions">
            {auth.isAuthenticated ? (
              <Link className="mobile-profile-action" to="/profile" onClick={() => setMenuOpen(false)}>
                <span className="avc">
                  {profileImageUrl ? (
                    <img src={profileImageUrl} alt="" />
                  ) : profileInitial ? (
                    profileInitial
                  ) : (
                    <UserRound size={16} />
                  )}
                </span>
                {firstName && <span className="mobile-profile-name">{firstName}</span>}
              </Link>
            ) : (
              <Link className="mobile-login-action" to="/login" onClick={() => setMenuOpen(false)}>
                Login
              </Link>
            )}
          </div>
          <button
            type="button"
            ref={menuToggleRef}
            className="burger"
            aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
            aria-expanded={menuOpen}
            aria-controls="customer-navigation"
            onClick={() => {
              setMenuOpen((open) => !open);
              setPropertyOpen(false);
            }}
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
              <div className="property-nav" ref={propertyNavRef}>
                <button
                  type="button"
                  ref={propertyToggleRef}
                  className="property-nav-toggle"
                  aria-expanded={propertyOpen}
                  aria-controls="property-type-menu"
                  onClick={() => setPropertyOpen((open) => !open)}
                >
                  Property Type <ChevronDown size={14} />
                </button>
                <div id="property-type-menu" className="property-nav-menu" hidden={!propertyOpen}>
                  {PROPERTY_TYPES.map((propertyType) => (
                    <Link
                      key={propertyType}
                      to={`/hotels?propertyType=${encodeURIComponent(propertyType)}`}
                      onClick={() => { setPropertyOpen(false); setMenuOpen(false); }}
                    >
                      {propertyType}
                    </Link>
                  ))}
                </div>
              </div>
              <NavLink to="/offers" onClick={() => setMenuOpen(false)}>Offers</NavLink>
              <NavLink to="/about" onClick={() => setMenuOpen(false)}>About</NavLink>
              <NavLink to="/contact" onClick={() => setMenuOpen(false)}>Contact</NavLink>
              {auth.isAuthenticated && (
                <div className="drawer-account-links">
                  <NavLink to="/profile" onClick={() => setMenuOpen(false)}>
                    <UserRound size={16} /> My Profile
                  </NavLink>
                  <NavLink to="/bookings" onClick={() => setMenuOpen(false)}>
                    <Ticket size={16} /> My Bookings
                  </NavLink>
                  <NavLink to="/wishlist" onClick={() => setMenuOpen(false)}>
                    <Heart size={16} /> Wishlist
                  </NavLink>
                  <NavLink to="/notifications" onClick={() => setMenuOpen(false)}>
                    <Bell size={16} /> Notifications
                  </NavLink>
                  <button type="button" className="drawer-signout" onClick={signOut}>
                    <LogOut size={16} /> Logout
                  </button>
                </div>
              )}
            </div>
            <div className="acts">
              <a className="huw-btn navy sm" href={`${VENDOR_PORTAL_URL}/vendor/register`} onClick={() => setMenuOpen(false)}>
                List Your Property
              </a>
              {auth.isAuthenticated ? (
                <>
                  <Link className="header-bookings-link" to="/bookings" onClick={() => setMenuOpen(false)}>
                    <Ticket size={16} />
                    <span>My Bookings</span>
                  </Link>
                  <Link className="header-wishlist-link" to="/wishlist" aria-label="Wishlist" onClick={() => setMenuOpen(false)}>
                    <Heart size={17} />
                  </Link>
                  <NotificationBell audience="customer" viewAllPath="/notifications" />
                  <div className="dd" ref={profileMenuRef}>
                    <button
                      type="button"
                      className="av"
                      onClick={() => setDdOpen((open) => !open)}
                      aria-expanded={ddOpen}
                      aria-haspopup="menu"
                      aria-label="Open account menu"
                    >
                      <span className="avc">
                        {profileImageUrl ? (
                          <img src={profileImageUrl} alt="" />
                        ) : profileInitial ? (
                          profileInitial
                        ) : (
                          <UserRound size={16} />
                        )}
                      </span>
                      {firstName && <span>{firstName}</span>}
                      <ChevronDown size={14} />
                    </button>
                    {ddOpen && (
                      <>
                        <div className="fixed inset-0 z-40" onClick={() => setDdOpen(false)} />
                        <div className="dd-m" role="menu" onClick={() => { setDdOpen(false); setMenuOpen(false); }}>
                          <Link to="/profile" role="menuitem"><UserRound size={15} /> My Profile</Link>
                          <Link to="/bookings"><Ticket size={15} /> My Bookings</Link>
                          <Link to="/wishlist"><Heart size={15} /> Wishlist</Link>
                          <Link to="/notifications"><Bell size={15} /> Notifications</Link>
                          <button type="button" role="menuitem" onClick={signOut}>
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
        <div className={`wrap footer-grid${destinations.length ? ' has-destinations' : ''}`}>
          <div className="footer-brand">
            <BrandLogo />
            <p>Explore hotel stays and find details to plan your next trip.</p>
          </div>
          <nav className="footer-links" aria-labelledby="footer-explore">
            <h4 id="footer-explore">Explore</h4>
            <Link to="/hotels">Hotels</Link>
            <Link to="/offers">Offers</Link>
            <Link to="/about">About Us</Link>
            <Link to="/contact">Contact Us</Link>
            <Link to="/bookings">My Bookings</Link>
            <Link to="/wishlist">Wishlist</Link>
          </nav>
          {destinations.length > 0 && (
            <nav className="footer-links" aria-labelledby="footer-destinations">
              <h4 id="footer-destinations">Popular Destinations</h4>
              {destinations.slice(0, 6).map((destination) => (
                <Link key={destination.id || destination.name} to={`/hotels?city=${encodeURIComponent(destination.name)}`}>
                  Hotels in {destination.name}
                </Link>
              ))}
            </nav>
          )}
          <nav className="footer-links" aria-labelledby="footer-support">
            <h4 id="footer-support">Support &amp; Legal</h4>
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
