import { Bell, Heart, LogOut, Mail, MapPin, Phone, Star, Ticket, UserRound } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext.jsx';

export default function AccountPage() {
  const auth = useAuth('customer');
  const navigate = useNavigate();
  const signOut = async () => {
    await auth.logout();
    toast.success('You have signed out.');
    navigate('/', { replace: true });
  };
  return <section className="page-section wrap account-page">
    <div className="content-hero"><span className="eyebrow">Your HotelUpWala</span><h1>Good to have you here, {auth.user?.name?.split(' ')[0] || 'traveller'}.</h1><p>Manage your bookings, profile, and travel preferences.</p></div>
    <div className="account-card">
      <div className="account-avatar">{auth.user?.name?.slice(0, 1)?.toUpperCase() || 'G'}</div>
      <div className="account-details">
        <h2>{auth.user?.name}</h2>
        {auth.user?.email && <p><Mail size={16} /> {auth.user.email}</p>}
        {auth.user?.mobile && <p><Phone size={16} /> {auth.user.mobile}</p>}
        <p><UserRound size={16} /> Customer account</p>
      </div>
      <button className="huw-btn line" onClick={signOut}><LogOut size={16} /> Sign out</button>
    </div>
    <nav className="account-shortcuts" aria-label="Customer account">
      <Link to="/bookings"><Ticket size={19} /><span><b>My bookings</b><small>View stay details and status</small></span></Link>
      <Link to="/wishlist"><Heart size={19} /><span><b>Saved stays</b><small>Hotels saved for later</small></span></Link>
      <Link to="/profile"><UserRound size={19} /><span><b>Profile</b><small>Update your contact details</small></span></Link>
      <Link to="/addresses"><MapPin size={19} /><span><b>Addresses</b><small>Manage saved addresses</small></span></Link>
      <Link to="/notifications"><Bell size={19} /><span><b>Notifications</b><small>Booking and account updates</small></span></Link>
      <Link to="/reviews"><Star size={19} /><span><b>Reviews</b><small>Review eligible stays</small></span></Link>
      <Link to="/support"><Mail size={19} /><span><b>Help & support</b><small>Contact our support team</small></span></Link>
    </nav>
  </section>;
}
