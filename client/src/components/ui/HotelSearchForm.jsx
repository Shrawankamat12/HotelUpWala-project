import { Search } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { addDays, todayISO } from '../../utils/format.js';
import toast from 'react-hot-toast';

export default function HotelSearchForm({ destinations = [], compact = false, initial = {} }) {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    city: initial.city || '',
    checkIn: initial.checkIn || '',
    checkOut: initial.checkOut || '',
    adults: initial.adults || '2',
    children: initial.children || '0',
    rooms: initial.rooms || '1',
    q: initial.q || '',
  });
  const update = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  const submit = (event) => {
    event.preventDefault();
    if (Boolean(form.checkIn) !== Boolean(form.checkOut)) {
      toast.error('Choose both check-in and check-out dates, or leave both blank.');
      return;
    }
    if (form.checkIn && form.checkOut <= form.checkIn) {
      toast.error('Check-out must be after check-in.');
      return;
    }
    const params = new URLSearchParams();
    if (form.city.trim()) params.set('city', form.city.trim());
    if (form.q.trim()) params.set('q', form.q.trim());
    ['checkIn', 'checkOut', 'adults', 'children', 'rooms'].forEach((key) => {
      if (form[key]) params.set(key, form[key]);
    });
    params.set('page', '1');
    navigate(`/hotels?${params.toString()}`);
  };

  return (
    <form className={`search-panel ${compact ? 'search-panel-compact' : ''}`} onSubmit={submit}>
      <label className="search-field destination-field">
        <span>Destination</span>
        <input
          name="city"
          value={form.city}
          onChange={update}
          list="hotelupwala-destinations"
          placeholder="Where would you like to go?"
          autoComplete="off"
        />
        <datalist id="hotelupwala-destinations">
          {destinations.map((destination) => <option key={destination.id || destination.name} value={destination.name} />)}
        </datalist>
      </label>
      <label className="search-field">
        <span>Check in</span>
        <input type="date" name="checkIn" min={todayISO()} value={form.checkIn} onChange={(e) => {
          update(e);
          if (form.checkOut && e.target.value >= form.checkOut) setForm((s) => ({ ...s, checkIn: e.target.value, checkOut: '' }));
        }} />
      </label>
      <label className="search-field">
        <span>Check out</span>
        <input type="date" name="checkOut" min={form.checkIn || addDays(1)} value={form.checkOut} onChange={update} />
      </label>
      <label className="search-field guest-field">
        <span>Guests</span>
        <select name="adults" value={form.adults} onChange={update}>
          {[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n} adult{n > 1 ? 's' : ''}</option>)}
        </select>
      </label>
      <label className="search-field guest-field">
        <span>Rooms</span>
        <select name="rooms" value={form.rooms} onChange={update}>
          {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} room{n > 1 ? 's' : ''}</option>)}
        </select>
      </label>
      <label className="search-field guest-field">
        <span>Children</span>
        <select name="children" value={form.children} onChange={update}>
          {[0, 1, 2, 3, 4].map((n) => <option key={n} value={n}>{n} child{n === 1 ? '' : 'ren'}</option>)}
        </select>
      </label>
      <button className="huw-btn search-submit" type="submit"><Search size={17} /> Find a stay</button>
    </form>
  );
}
