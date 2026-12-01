import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell, Building2, CalendarDays, ChevronDown, CircleHelp, LayoutDashboard,
  LogOut, Menu, MessageSquareText, PackageOpen, PanelLeftClose, PanelLeftOpen,
  Star, UserRound, Wallet, X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useSocket } from '../../context/SocketContext.jsx';
import { engagementService } from '../../services/engagementService.js';
import { extractError } from '../../utils/format.js';
import BrandMark from '../../components/ui/BrandMark.jsx';
import '../../styles/vendor/layout.css';

const navigation = [
  { to: '/vendor', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/vendor/properties', label: 'Properties', icon: Building2 },
  { to: '/vendor/inventory', label: 'Rooms & inventory', icon: PackageOpen },
  { to: '/vendor/bookings', label: 'Bookings', icon: CalendarDays },
  { to: '/vendor/earnings', label: 'Earnings & payouts', icon: Wallet },
  { to: '/vendor/reviews', label: 'Guest reviews', icon: Star },
  { to: '/vendor/notifications', label: 'Notifications', icon: Bell },
  { to: '/vendor/support', label: 'Support', icon: CircleHelp },
  { to: '/vendor/profile', label: 'Business profile', icon: UserRound },
];

export default function VendorLayout() {
  const auth = useAuth('vendor');
  const { subscribe } = useSocket('vendor');
  const location = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [unread, setUnread] = useState(null);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    let active = true;
    const loadUnread = () => {
      engagementService.unreadCount('vendor')
        .then((result) => {
          const count = typeof result === 'number' ? result : result?.unread ?? result?.count ?? result?.unreadCount;
          if (active && Number.isFinite(Number(count))) setUnread(Number(count));
        })
        .catch(() => { if (active) setUnread(null); });
    };
    loadUnread();
    const unsub = subscribe((ev) => {
      if (ev === 'notification' || ev === 'booking:new') loadUnread();
    });
    return () => { active = false; unsub(); };
  }, [location.pathname, subscribe]);

  useEffect(() => setMenuOpen(false), [location.pathname]);

  const logout = async () => {
    setLoggingOut(true);
    try {
      await auth.logout();
      navigate('/vendor/login', { replace: true });
    } finally {
      setLoggingOut(false);
    }
  };

  const vendor = auth.vendor || {};
  const user = auth.user || {};
  const displayName = vendor.businessName || vendor.name || user.name || 'Your business';

  return (
    <div className={`vendor-app${collapsed ? ' is-collapsed' : ''}${menuOpen ? ' menu-open' : ''}`}>
      {menuOpen && <button className="vendor-scrim" aria-label="Close menu" onClick={() => setMenuOpen(false)} />}
      <aside className="vendor-sidebar">
        <Link to="/vendor" className="vendor-brand" aria-label="HotelUpWala Partner home">
          <BrandMark className="vendor-brand-mark" alt="" />
          <span className="vendor-brand-copy"><b>hotelupwala</b><small>PARTNER PORTAL</small></span>
        </Link>
        <div className="vendor-workspace">
          <span className="vendor-workspace-avatar">{displayName.slice(0, 1).toUpperCase()}</span>
          <span className="vendor-workspace-text"><b>{displayName}</b><small>Hospitality partner</small></span>
          <ChevronDown size={15} />
        </div>
        <span className="vendor-nav-caption">WORKSPACE</span>
        <nav className="vendor-nav" aria-label="Vendor navigation">
          {navigation.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => `vendor-nav-link${isActive ? ' active' : ''}`}>
              <Icon size={18} strokeWidth={1.8} />
              <span>{label}</span>
              {label === 'Notifications' && unread > 0 && <em>{unread > 9 ? '9+' : unread}</em>}
            </NavLink>
          ))}
        </nav>
        <div className="vendor-sidebar-bottom">
          <div className="vendor-help-card">
            <span className="vendor-help-icon"><MessageSquareText size={17} /></span>
            <b>Need a hand?</b>
            <p>Our partner team is here to help.</p>
            <Link to="/vendor/support">Visit support <span>↗</span></Link>
          </div>
          <button className="vendor-logout" type="button" onClick={logout} disabled={loggingOut}>
            <LogOut size={17} /> {loggingOut ? 'Signing out…' : 'Sign out'}
          </button>
        </div>
      </aside>
      <div className="vendor-main">
        <header className="vendor-topbar">
          <button className="vendor-icon-button vendor-mobile-menu" onClick={() => setMenuOpen((v) => !v)} aria-label={menuOpen ? 'Close menu' : 'Open menu'}>
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
          <button className="vendor-icon-button vendor-collapse" onClick={() => setCollapsed((v) => !v)} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
            {collapsed ? <PanelLeftOpen size={19} /> : <PanelLeftClose size={19} />}
          </button>
          <div className="vendor-topbar-context"><span>Partner workspace</span><b> / {navigation.find((item) => item.to === location.pathname)?.label || 'Manage your business'}</b></div>
          <div className="vendor-topbar-actions">
            <Link to="/vendor/notifications" className="vendor-icon-button vendor-notify" aria-label="Notifications">
              <Bell size={19} />{unread > 0 && <i />}
            </Link>
            <div className="vendor-topbar-divider" />
            <Link to="/vendor/profile" className="vendor-account">
              <span>{(user.name || displayName).slice(0, 1).toUpperCase()}</span>
              <div><b>{user.name || vendor.ownerName || 'Partner account'}</b><small>Vendor account</small></div>
            </Link>
          </div>
        </header>
        <main className="vendor-content"><Outlet /></main>
      </div>
    </div>
  );
}

export function VendorOnlyLayout() {
  const auth = useAuth('vendor');
  useEffect(() => {
    if (!auth.initialized && !auth.loading) auth.ensureSession();
  }, [auth]);
  return <Outlet />;
}

export function vendorErrorMessage(error) {
  return extractError(error, 'We could not load this page. Please try again.');
}
