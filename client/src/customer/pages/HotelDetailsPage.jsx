import {
  ArrowLeft, ArrowRight, Bath, BedDouble, CalendarDays, Car, Check, CheckCircle2, ChevronLeft, ChevronRight,
  Clock3, Dumbbell, Heart, Home, Lock, Maximize2, Minus, Pencil, Plus, Search, Share2, ShieldCheck,
  Snowflake, Sparkles, Star, Tv, Users, Utensils, Waves, Wifi,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { publicApi } from '../../services/publicService.js';
import { customerService } from '../../services/customerService.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { addDays, extractError, inr, todayISO } from '../../utils/format.js';
import { customerImageUrl } from '../utils/media.js';
import RoomGuestSelector from '../../components/ui/RoomGuestSelector.jsx';
import { dayAfter, openDatePicker } from '../../utils/datePicker.js';
import { getRoomGuestTotals, isValidRoomGuests, parseRoomGuests, roomGuestSearchParams } from '../utils/roomGuests.js';
import ErrorState from '../../components/ui/ErrorState.jsx';
import { PageLoader } from '../../components/ui/LoadingState.jsx';
import StarRating from '../../components/ui/StarRating.jsx';
import HotelGallery from '../components/HotelGallery.jsx';
import NearbyPlaces from '../components/NearbyPlaces.jsx';
import '../../styles/customer/hotel-details.css';

const roomIdOf = (room) => String(room?.id || room?._id || '');
const nameOf = (item) => (typeof item === 'string' ? item : item?.name || '');

function iconFor(label = '') {
  const text = label.toLowerCase();
  if (/wi-?fi|internet|wireless/.test(text)) return Wifi;
  if (/park|garage|valet/.test(text)) return Car;
  if (/restaurant|dining|breakfast|kitchen|food|cafe|bar\b/.test(text)) return Utensils;
  if (/\bac\b|a\/c|air.?con|cooling/.test(text)) return Snowflake;
  if (/\btv\b|television/.test(text)) return Tv;
  if (/security|cctv|safe|guard/.test(text)) return ShieldCheck;
  if (/pool|swim/.test(text)) return Waves;
  if (/gym|fitness/.test(text)) return Dumbbell;
  if (/spa|massage|salon/.test(text)) return Sparkles;
  if (/bath|shower|geyser|toilet/.test(text)) return Bath;
  return Check;
}

function prettyDate(iso) {
  if (!iso) return '—';
  const date = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });
}

export default function HotelDetailPage() {
  const { idOrSlug } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const auth = useAuth('customer');
  const checkInRef = useRef(null);
  const checkOutRef = useRef(null);
  const summaryRef = useRef(null);
  const [hotel, setHotel] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [wishlisted, setWishlisted] = useState(false);
  const [wishlistBusy, setWishlistBusy] = useState(false);
  const [selectedRoomId, setSelectedRoomId] = useState('');
  const [quote, setQuote] = useState(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState('');
  const [amenitiesExpanded, setAmenitiesExpanded] = useState(false);
  const [descriptionExpanded, setDescriptionExpanded] = useState(false);
  const [roomImageIndexes, setRoomImageIndexes] = useState({});
  const [editStay, setEditStay] = useState(false);
  const searchKey = searchParams.toString();
  const detailParams = useMemo(() => {
    const currentParams = new URLSearchParams(searchKey);
    const scalarParams = Object.fromEntries(
      ['checkIn', 'checkOut', 'adults', 'children', 'rooms']
        .filter((key) => currentParams.has(key))
        .map((key) => [key, currentParams.get(key)])
    );
    const roomGuests = parseRoomGuests(currentParams.get('roomGuests'), scalarParams);
    return { ...scalarParams, ...roomGuestSearchParams(roomGuests) };
  }, [searchKey]);
  const [stayForm, setStayForm] = useState({
    checkIn: searchParams.get('checkIn') || '',
    checkOut: searchParams.get('checkOut') || '',
    roomGuests: parseRoomGuests(searchParams.get('roomGuests'), {
      rooms: searchParams.get('rooms') || '1',
      adults: searchParams.get('adults') || '2',
      children: searchParams.get('children') || '0',
    }),
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [hotelData, reviewData] = await Promise.all([
        publicApi.hotelDetails(idOrSlug, detailParams),
        publicApi.hotelReviews(idOrSlug, { page: 1, limit: 6 }).catch(() => ({ data: [] })),
      ]);
      setHotel(hotelData);
      setSelectedRoomId((current) => hotelData.rooms?.some((room) => roomIdOf(room) === current)
        ? current
        : roomIdOf(hotelData.rooms?.[0]));
      setReviews(reviewData.data || []);
    } catch (err) {
      setError(extractError(err, 'This stay could not be found.'));
    } finally {
      setLoading(false);
    }
  }, [detailParams, idOrSlug]);

  const selectedRoom = hotel?.rooms?.find((room) => roomIdOf(room) === selectedRoomId);
  const roomAvailabilityMatchesForm = Boolean(
    hotel?.stay
    && hotel.stay.checkIn === stayForm.checkIn
    && hotel.stay.checkOut === stayForm.checkOut
    && JSON.stringify(hotel.stay.roomGuests || []) === JSON.stringify(stayForm.roomGuests)
  );
  const quotePayload = useMemo(() => {
    const hotelId = hotel?.id || hotel?._id;
    if (!hotelId || !selectedRoomId || !stayForm.checkIn || !stayForm.checkOut || stayForm.checkOut <= stayForm.checkIn) return null;
    const totals = getRoomGuestTotals(stayForm.roomGuests);
    return {
      hotelId,
      roomId: selectedRoomId,
      checkIn: stayForm.checkIn,
      checkOut: stayForm.checkOut,
      rooms: stayForm.roomGuests.length,
      ...totals,
      roomGuests: stayForm.roomGuests,
    };
  }, [hotel, selectedRoomId, stayForm.checkIn, stayForm.checkOut, stayForm.roomGuests]);
  const quoteKey = quotePayload ? JSON.stringify(quotePayload) : '';
  const displayedQuote = quote?.key === quoteKey ? quote.data : null;

  useEffect(() => {
    if (!quoteKey) {
      setQuote(null);
      setQuoteError('');
      setQuoteLoading(false);
      return undefined;
    }
    let active = true;
    setQuote(null);
    setQuoteError('');
    setQuoteLoading(true);
    publicApi.bookingQuote(JSON.parse(quoteKey))
      .then((result) => { if (active) setQuote({ key: quoteKey, data: result }); })
      .catch((err) => { if (active) setQuoteError(extractError(err, 'A current quote is not available for this selection.')); })
      .finally(() => { if (active) setQuoteLoading(false); });
    return () => { active = false; };
  }, [quoteKey]);

  useEffect(() => {
    setStayForm((current) => ({
      ...current,
      ...detailParams,
      roomGuests: parseRoomGuests(detailParams.roomGuests, detailParams),
    }));
    load();
  }, [detailParams, idOrSlug, load]);

  useEffect(() => {
    const hotelId = hotel?.id || hotel?._id;
    if (!auth.isAuthenticated || !hotelId) {
      setWishlisted(false);
      return;
    }
    customerService.wishlistIds()
      .then((ids) => setWishlisted(ids.some((id) => String(id) === String(hotelId))))
      .catch(() => setWishlisted(false));
  }, [auth.isAuthenticated, hotel]);

  const toggleWishlist = async () => {
    if (!auth.isAuthenticated) {
      navigate('/login');
      return;
    }
    const hotelId = hotel?.id || hotel?._id;
    if (!hotelId || wishlistBusy) return;
    setWishlistBusy(true);
    try {
      if (wishlisted) await customerService.removeWishlist(hotelId);
      else await customerService.addWishlist(hotelId);
      setWishlisted(!wishlisted);
      toast.success(wishlisted ? 'Removed from your wishlist.' : 'Saved to your wishlist.');
    } catch (err) {
      toast.error(extractError(err, 'Could not update your wishlist.'));
    } finally {
      setWishlistBusy(false);
    }
  };

  const shareHotel = async () => {
    const shareData = { title: hotel.hotelName, url: window.location.href };
    try {
      if (navigator.share) {
        await navigator.share(shareData);
        return;
      }
      await navigator.clipboard.writeText(shareData.url);
      toast.success('Link copied to clipboard.');
    } catch (err) {
      if (err.name === 'AbortError') return;
      try {
        const input = document.createElement('textarea');
        input.value = shareData.url;
        input.setAttribute('readonly', '');
        input.style.position = 'absolute';
        input.style.left = '-9999px';
        document.body.append(input);
        input.select();
        const copied = document.execCommand('copy');
        input.remove();
        if (!copied) throw new Error('Clipboard unavailable');
        toast.success('Link copied to clipboard.');
      } catch {
        toast.error('Could not copy this link on your device.');
      }
    }
  };

  const checkAvailability = (event) => {
    event.preventDefault();
    if (!stayForm.checkIn || !stayForm.checkOut || stayForm.checkOut <= stayForm.checkIn) {
      toast.error('Choose valid check-in and check-out dates to check availability.');
      return;
    }
    const params = new URLSearchParams({
      checkIn: stayForm.checkIn,
      checkOut: stayForm.checkOut,
      ...roomGuestSearchParams(stayForm.roomGuests),
    });
    setEditStay(false);
    navigate(`/hotels/${idOrSlug}?${params.toString()}`);
  };

  const continueToCheckout = () => {
    if (!displayedQuote || !selectedRoomId) return;
    const params = new URLSearchParams({
      hotelId: String(hotel.id || hotel._id),
      roomId: selectedRoomId,
      checkIn: stayForm.checkIn,
      checkOut: stayForm.checkOut,
      ...roomGuestSearchParams(stayForm.roomGuests),
    });
    navigate(`/checkout?${params.toString()}`);
  };

  const scrollToSummary = () => summaryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  const selectRoom = (roomId, { scroll = false } = {}) => {
    setSelectedRoomId(roomId);
    if (scroll && window.matchMedia('(max-width: 1100px)').matches) scrollToSummary();
  };

  const setRoomCount = (roomId, count) => {
    setSelectedRoomId(roomId);
    setStayForm((current) => {
      const base = current.roomGuests;
      const next = base.slice(0, count);
      while (next.length < count) next.push({ ...(base[base.length - 1] || { adults: 2, children: 0 }) });
      return isValidRoomGuests(next) ? { ...current, roomGuests: next } : current;
    });
  };

  const jumpToRoom = (roomId) => {
    setSelectedRoomId(roomId);
    document.getElementById(`room-${roomId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  if (loading) return <PageLoader message="Opening the details of this stay..." />;
  if (error) return <section className="wrap page-section"><Link className="subtle-link" to="/hotels"><ArrowLeft size={16} /> Back to stays</Link><ErrorState message={error} onRetry={load} /></section>;

  const images = (hotel.images || []).map(customerImageUrl).filter(Boolean);
  const address = hotel.address ? [hotel.address.line1, hotel.address.line2, hotel.address.locality, hotel.city, hotel.state, hotel.postalCode].filter(Boolean).join(', ') : [hotel.city, hotel.state].filter(Boolean).join(', ');
  const hotelHighlights = [
    ...(hotel.highlights || []),
    ...(hotel.amenities || []).map(nameOf),
    ...(hotel.facilities || []),
  ]
    .filter((highlight) => typeof highlight === 'string' && highlight.trim())
    .filter((highlight, index, list) => list.findIndex((item) => item.trim().toLowerCase() === highlight.trim().toLowerCase()) === index);
  const propertyFeatures = [...(hotel.amenities || []).map(nameOf), ...(hotel.facilities || []).map(nameOf)]
    .filter((feature) => typeof feature === 'string' && feature.trim())
    .filter((feature, index, list) => list.findIndex((item) => item.trim().toLowerCase() === feature.trim().toLowerCase()) === index);
  const descriptionText = typeof hotel.description === 'string' ? hotel.description.trim() : '';
  const descriptionIsLong = descriptionText.length > 320;
  const guestTotals = getRoomGuestTotals(stayForm.roomGuests);
  const datesValid = Boolean(stayForm.checkIn && stayForm.checkOut && stayForm.checkOut > stayForm.checkIn);
  const showStayForm = editStay || !datesValid;
  const policyOf = (room) => room?.cancellationPolicy || hotel.cancellationPolicy;
  const isFreeCancel = (room) => {
    const policy = policyOf(room);
    return policy?.type === 'free' || /free cancel/i.test(policy?.description || '');
  };
  const hotelFreeHours = hotel.cancellationPolicy?.type === 'free'
    ? hotel.cancellationPolicy.rules?.find((rule) => rule.refundPercent === 100)?.hoursBeforeCheckIn
    : null;
  const focusBookingForm = () => {
    setEditStay(true);
    scrollToSummary();
  };
  const quoteRoomCharges = displayedQuote ? (displayedQuote.roomCharges ?? displayedQuote.subtotal ?? 0) : 0;
  const arrivalFacts = [
    hotel.checkInTime && { key: 'check-in', Icon: Clock3, text: `Check-in: ${hotel.checkInTime}` },
    hotel.checkOutTime && { key: 'check-out', Icon: Clock3, text: `Check-out: ${hotel.checkOutTime}` },
    hotel.policies?.idRequired && { key: 'id', Icon: ShieldCheck, text: 'Photo identification required' },
    typeof hotel.policies?.childPolicy === 'string' && hotel.policies.childPolicy.trim() && { key: 'child', Icon: Users, text: hotel.policies.childPolicy.trim() },
    typeof hotel.policies?.extraBedPolicy === 'string' && hotel.policies.extraBedPolicy.trim() && { key: 'extra-bed', Icon: BedDouble, text: hotel.policies.extraBedPolicy.trim() },
    hotel.policies?.smokingAllowed === true && { key: 'smoking', Icon: Sparkles, text: 'Smoking allowed' },
    typeof hotel.policies?.other === 'string' && hotel.policies.other.trim() && { key: 'other', Icon: Check, text: hotel.policies.other.trim() },
    typeof hotel.cancellationPolicy?.description === 'string' && hotel.cancellationPolicy.description.trim() && { key: 'cancellation', Icon: ShieldCheck, text: hotel.cancellationPolicy.description.trim() },
  ].filter(Boolean);

  return (
    <article className="wrap hd-page">
      <nav className="hd-breadcrumb" aria-label="Breadcrumb">
        <Link to="/" aria-label="Home"><Home size={14} /></Link><ChevronRight size={13} aria-hidden="true" />
        <Link to="/hotels">Hotels</Link><ChevronRight size={13} aria-hidden="true" />
        <span aria-current="page">{hotel.hotelName}</span>
      </nav>

      <header className="hd-heading">
        <div className="hd-heading-main">
          {(hotel.category?.name || hotel.propertyType) && <span className="eyebrow">{hotel.category?.name || hotel.propertyType}</span>}
          <h1>{hotel.hotelName}</h1>
          {(hotel.starRating > 0 || hotel.averageRating > 0) && (
            <div className="hd-rating-row">
              {hotel.starRating > 0 && <StarRating count={hotel.starRating} size={16} />}
              {hotel.averageRating > 0 && <span className="hd-rating-chip">{Number(hotel.averageRating).toFixed(1)}</span>}
              {hotel.totalReviews > 0 && <span className="hd-review-count">({hotel.totalReviews} Reviews)</span>}
            </div>
          )}
          {address && <p className="hd-address"><span>{address}</span></p>}
        </div>
        <div className="hd-heading-actions">
          <button type="button" className={`hd-pill-btn ${wishlisted ? 'on' : ''}`} onClick={toggleWishlist} disabled={wishlistBusy}>
            <Heart size={16} fill={wishlisted ? 'currentColor' : 'none'} /> {wishlisted ? 'Saved to Wishlist' : 'Add to Wishlist'}
          </button>
          <button type="button" className="hd-pill-btn" onClick={shareHotel}><Share2 size={16} /> Share</button>
        </div>
      </header>

      <HotelGallery images={images} hotelName={hotel.hotelName} />

      <section className="hd-facts" aria-label="Hotel highlights and room categories">
        <div className="hd-card hd-highlights">
          <h2><Star size={18} fill="currentColor" /> Hotel Highlights</h2>
          {hotelHighlights.length > 0 ? (
            <ul>
              {hotelHighlights.slice(0, 8).map((highlight) => {
                const Icon = iconFor(highlight);
                return <li key={highlight}><Icon size={17} /> {highlight}</li>;
              })}
            </ul>
          ) : <p className="hd-muted">No highlights have been listed for this stay yet.</p>}
        </div>
        {hotel.rooms?.length > 0 && (
          <div className="hd-card hd-categories">
            <h2><BedDouble size={18} /> Choose Room Category</h2>
            <div className="hd-category-pills" role="group" aria-label="Select a room type">
              {hotel.rooms.map((room) => {
                const active = roomIdOf(room) === selectedRoomId;
                return (
                  <button type="button" key={roomIdOf(room)} className={active ? 'active' : ''} aria-pressed={active} onClick={() => jumpToRoom(roomIdOf(room))}>
                    <BedDouble size={17} /> {room.roomName}
                    {active && <span className="hd-pill-check"><Check size={11} strokeWidth={3} /></span>}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      <div className="hd-columns">
        <div className="hd-main">
          <section id="rooms" aria-labelledby="hd-rooms-title">
            <div className="hd-section-head">
              <BedDouble size={30} />
              <div>
                <h2 id="hd-rooms-title">Choose Your Room</h2>
                <p>Comfortable rooms for a perfect stay</p>
              </div>
            </div>
            {hotel.rooms?.length > 0 ? (
              <div className="hd-room-list">
                {hotel.rooms.map((room) => {
                  const roomId = roomIdOf(room);
                  const selected = roomId === selectedRoomId;
                  const roomImages = (room.images || []).map(customerImageUrl).filter(Boolean);
                  const imageIndex = roomImages.length ? Math.min(roomImageIndexes[roomId] || 0, roomImages.length - 1) : 0;
                  const moveRoomImage = (direction) => setRoomImageIndexes((current) => {
                    const currentIndex = Math.min(current[roomId] || 0, roomImages.length - 1);
                    return { ...current, [roomId]: (currentIndex + direction + roomImages.length) % roomImages.length };
                  });
                  const roomAmenities = (room.amenities || []).map(nameOf).filter(Boolean).slice(0, 3);
                  const specs = [
                    typeof room.maxGuests === 'number' && { Icon: Users, text: `Up to ${room.maxGuests} Guest${room.maxGuests === 1 ? '' : 's'}` },
                    room.roomSize && { Icon: Maximize2, text: room.roomSize },
                    room.bedType && { Icon: BedDouble, text: room.bedType },
                  ].filter(Boolean);
                  const live = roomAvailabilityMatchesForm && room.available && Number(room.pricePerNight) > 0;
                  const free = isFreeCancel(room);
                  const policyText = !free && policyOf(room)?.description;
                  return (
                    <article id={`room-${roomId}`} className={`hd-room ${selected ? 'is-selected' : ''}`} key={roomId}>
                      <div className="hd-room-media">
                        {roomImages.length > 0
                          ? <img src={roomImages[imageIndex]} alt={`${room.roomName} at ${hotel.hotelName}, photo ${imageIndex + 1} of ${roomImages.length}`} loading="lazy" onError={(event) => { event.currentTarget.hidden = true; }} />
                          : <div className="hd-room-noimg"><BedDouble size={32} /></div>}
                        {roomImages.length > 1 && (
                          <>
                            <button className="hd-room-nav previous" type="button" aria-label={`Previous ${room.roomName} photo`} onClick={() => moveRoomImage(-1)}><ChevronLeft size={16} /></button>
                            <button className="hd-room-nav next" type="button" aria-label={`Next ${room.roomName} photo`} onClick={() => moveRoomImage(1)}><ChevronRight size={16} /></button>
                          </>
                        )}
                        {roomImages.length > 0 && <span className="hd-photo-count" aria-live="polite">{imageIndex + 1} / {roomImages.length}</span>}
                      </div>

                      <div className="hd-room-body">
                        <div className="hd-room-top">
                          <h3>{room.roomName}</h3>
                          {free && <span className="hd-free-cancel"><CheckCircle2 size={14} /> Free Cancellation</span>}
                        </div>
                        {room.roomDescription && <p className="hd-room-desc">{room.roomDescription}</p>}
                        <div className="hd-specs">
                          {specs.length > 0 && <ul>{specs.map((spec) => <li key={spec.text}><spec.Icon size={15} /> {spec.text}</li>)}</ul>}
                          {roomAmenities.length > 0 && <ul>{roomAmenities.map((amenity) => { const Icon = iconFor(amenity); return <li key={amenity}><Icon size={15} /> {amenity}</li>; })}</ul>}
                        </div>
                        {(room.mealPlan || policyText) && (
                          <p className="hd-room-note">
                            {room.mealPlan && <span className="hd-meal">{room.mealPlan.replace(/_/g, ' ')}</span>}
                            {policyText && <span><ShieldCheck size={13} /> {policyText}</span>}
                          </p>
                        )}
                      </div>

                      <div className="hd-room-buy">
                        {live ? (
                          <div className="hd-price"><b>{inr(room.pricePerNight)}</b><small> / night</small><span>+ Taxes &amp; Fees</span></div>
                        ) : roomAvailabilityMatchesForm && room.available === false ? (
                          <div className="hd-price"><span className="hd-unavailable">Unavailable for these dates</span></div>
                        ) : Number(room.basePrice) > 0 ? (
                          <div className="hd-price"><b>{inr(room.basePrice)}</b><small> / night</small><span>Listed rate · + Taxes &amp; Fees</span></div>
                        ) : (
                          <div className="hd-price"><span>Choose dates for rates</span></div>
                        )}
                        {roomAvailabilityMatchesForm && room.available === true && Number.isFinite(room.roomsLeft) && room.roomsLeft <= 5 && (
                          <span className="hd-left">Only {room.roomsLeft} room{room.roomsLeft === 1 ? '' : 's'} left</span>
                        )}
                        <div className="hd-stepper" role="group" aria-label={`Number of rooms for ${room.roomName}`}>
                          <button type="button" onClick={() => setRoomCount(roomId, stayForm.roomGuests.length - 1)} disabled={stayForm.roomGuests.length <= 1} aria-label="Fewer rooms"><Minus size={15} /></button>
                          <span aria-live="polite">{stayForm.roomGuests.length}</span>
                          <button type="button" onClick={() => setRoomCount(roomId, stayForm.roomGuests.length + 1)} disabled={stayForm.roomGuests.length >= 2} aria-label="More rooms"><Plus size={15} /></button>
                        </div>
                        <button
                          type="button"
                          className={`hd-select-btn ${selected ? 'is-selected' : ''}`}
                          aria-pressed={selected}
                          onClick={() => selectRoom(roomId, { scroll: true })}
                        >
                          {selected ? <><Check size={16} /> Selected</> : <>Select Room <ArrowRight size={16} /></>}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="detail-no-rooms" role="status">No bookable room types are listed for this stay right now.</div>
            )}
          </section>
        </div>

        <aside className="hd-aside" ref={summaryRef} id="booking-summary">
          <div className="hd-summary">
            <div className="hd-summary-head"><CalendarDays size={20} /> Booking Summary</div>
            <div className="hd-summary-body">
              <div className="hd-summary-hotel">
                {images[0] && <img src={images[0]} alt="" onError={(event) => { event.currentTarget.hidden = true; }} />}
                <div>
                  <strong>{hotel.hotelName}</strong>
                  {hotel.averageRating > 0 && (
                    <span className="hd-summary-rating">
                      <Star size={13} fill="currentColor" /> {Number(hotel.averageRating).toFixed(1)}{hotel.totalReviews > 0 ? ` (${hotel.totalReviews} reviews)` : ''}
                    </span>
                  )}
                </div>
              </div>

              <dl className="hd-summary-rows">
                <div><dt><CalendarDays size={15} /> Check-in</dt><dd>{prettyDate(stayForm.checkIn)}</dd></div>
                <div><dt><CalendarDays size={15} /> Check-out</dt><dd>{prettyDate(stayForm.checkOut)}</dd></div>
                <div><dt><Users size={15} /> Guests</dt><dd>{guestTotals.adults} Adult{guestTotals.adults === 1 ? '' : 's'}{guestTotals.children ? `, ${guestTotals.children} Child${guestTotals.children === 1 ? '' : 'ren'}` : ''}</dd></div>
                <div><dt><BedDouble size={15} /> Rooms</dt><dd>{stayForm.roomGuests.length} Room{stayForm.roomGuests.length === 1 ? '' : 's'}</dd></div>
              </dl>

              {!showStayForm && (
                <button type="button" className="hd-edit-btn" onClick={() => setEditStay(true)}><Pencil size={14} /> Change dates or guests</button>
              )}
              {showStayForm && (
                <form className="hd-stay-form" onSubmit={checkAvailability}>
                  <label>
                    Check in
                    <span className="hd-input">
                      <CalendarDays size={16} aria-hidden="true" />
                      <input ref={checkInRef} type="date" min={todayISO()} value={stayForm.checkIn} onClick={(event) => openDatePicker(event.currentTarget)} onChange={(event) => {
                        const checkIn = event.target.value;
                        setStayForm((current) => ({
                          ...current,
                          checkIn,
                          checkOut: current.checkOut && current.checkOut <= checkIn ? '' : current.checkOut,
                        }));
                        if (checkOutRef.current) checkOutRef.current.min = dayAfter(checkIn);
                        openDatePicker(checkOutRef.current);
                      }} />
                    </span>
                  </label>
                  <label>
                    Check out
                    <span className="hd-input">
                      <CalendarDays size={16} aria-hidden="true" />
                      <input ref={checkOutRef} type="date" min={stayForm.checkIn ? dayAfter(stayForm.checkIn) : addDays(1)} value={stayForm.checkOut} onClick={(event) => openDatePicker(event.currentTarget)} onChange={(event) => setStayForm((current) => ({ ...current, checkOut: event.target.value }))} />
                    </span>
                  </label>
                  <RoomGuestSelector
                    compact
                    roomGuests={stayForm.roomGuests}
                    onChange={(roomGuests) => setStayForm((current) => ({ ...current, roomGuests }))}
                  />
                  <button className="hd-outline-btn" type="submit"><Search size={16} /> Check availability</button>
                </form>
              )}

              <section className="hd-quote" aria-live="polite" aria-label="Live booking quote">
                {selectedRoom && <h3>{selectedRoom.roomName}</h3>}
                {!quotePayload && <p className="hd-hint">Choose your dates to see a live quote for this room.</p>}
                {quoteLoading && <p className="hd-hint" role="status">Checking current price and availability…</p>}
                {quoteError && !quoteLoading && <p className="hd-error" role="status">{quoteError}</p>}
                {displayedQuote && !quoteLoading && (
                  <dl>
                    <div><dt>Room Charges <small>({displayedQuote.rooms || displayedQuote.roomQuantity || 1} room × {displayedQuote.nights || 1} night{(displayedQuote.nights || 1) === 1 ? '' : 's'})</small></dt><dd>{inr(quoteRoomCharges)}</dd></div>
                    {displayedQuote.extraGuestCharges > 0 && <div><dt>Extra guest charges</dt><dd>{inr(displayedQuote.extraGuestCharges)}</dd></div>}
                    {displayedQuote.discount > 0 && <div className="hd-discount"><dt>Coupon discount{displayedQuote.coupon?.code ? ` (${displayedQuote.coupon.code})` : ''}</dt><dd>-{inr(displayedQuote.discount)}</dd></div>}
                    <div><dt>Taxes &amp; Fees</dt><dd>{inr(displayedQuote.taxes ?? 0)}</dd></div>
                    <div className="hd-total"><dt>Total Amount</dt><dd>{inr(displayedQuote.totalAmount)}</dd></div>
                  </dl>
                )}
              </section>

              <button type="button" className="hd-book-btn" onClick={continueToCheckout} disabled={!displayedQuote || quoteLoading}>
                <Lock size={17} /> Proceed to Book <ArrowRight size={17} />
              </button>
              {hotel.instantBooking && <span className="hd-instant"><Check size={14} /> Instant booking available</span>}
              <small className="hd-note">Price and availability are checked again at checkout.</small>
            </div>
            <div className="hd-secure">
              <ShieldCheck size={26} />
              <div><strong>100% Secure Booking</strong><span>Your details are safe with us</span></div>
            </div>
          </div>

          <div className="hd-card hd-good">
            <h3>Good to Know</h3>
            <ul>
              {hotel.checkInTime && <li><Check size={15} /> Check-in: {hotel.checkInTime}</li>}
              {hotel.checkOutTime && <li><Check size={15} /> Check-out: {hotel.checkOutTime}</li>}
              {hotel.cancellationPolicy?.type === 'free' && <li><Check size={15} /> {hotelFreeHours ? `Free Cancellation up to ${hotelFreeHours} hrs before check-in` : 'Free Cancellation available'}</li>}
              {!hotel.checkInTime && !hotel.checkOutTime && hotel.cancellationPolicy?.type !== 'free' && <li className="hd-muted"><Clock3 size={15} /> Stay timings will be confirmed at booking.</li>}
            </ul>
          </div>

          {hotel.managedBy?.businessName && <div className="managed-card"><small>Hosted by</small><h3>{hotel.managedBy.businessName}</h3>{hotel.managedBy.about && <p>{hotel.managedBy.about}</p>}</div>}
        </aside>
      </div>

      <NearbyPlaces latitude={hotel.latitude} longitude={hotel.longitude} hotelName={hotel.hotelName} />

      <div className="detail-after-booking">
        {descriptionText && (
          <section className="detail-section">
            <span className="eyebrow">A little about this place</span>
            <h2>About this property</h2>
            <p className={`detail-description ${descriptionIsLong && !descriptionExpanded ? 'is-clamped' : ''}`}>
              {descriptionIsLong && !descriptionExpanded ? `${descriptionText.slice(0, 320).trim()}…` : descriptionText}
            </p>
            {descriptionIsLong && (
              <button className="detail-expand-button" type="button" aria-expanded={descriptionExpanded} onClick={() => setDescriptionExpanded((expanded) => !expanded)}>
                {descriptionExpanded ? 'Show less' : 'Read more'}
              </button>
            )}
          </section>
        )}
        {propertyFeatures.length > 0 && (
          <section className="detail-section">
            <span className="eyebrow">Thoughtful details</span>
            <h2>What this stay offers</h2>
            <div className="amenity-grid">
              {(amenitiesExpanded ? propertyFeatures : propertyFeatures.slice(0, 8)).map((feature) => {
                const FeatureIcon = iconFor(feature);
                return <span key={feature}><FeatureIcon size={17} /> {feature}</span>;
              })}
            </div>
            {propertyFeatures.length > 8 && (
              <button className="detail-expand-button" type="button" aria-expanded={amenitiesExpanded} onClick={() => setAmenitiesExpanded((expanded) => !expanded)}>
                {amenitiesExpanded ? 'Show fewer amenities' : `Show all ${propertyFeatures.length} amenities`}
              </button>
            )}
          </section>
        )}
        {arrivalFacts.length > 0 && (
          <section className="detail-section">
            <span className="eyebrow">The little details</span>
            <h2>Before you arrive</h2>
            <div className="check-times">
              {arrivalFacts.map((fact) => <p key={fact.key}><fact.Icon size={17} /> {fact.text}</p>)}
            </div>
          </section>
        )}
        {reviews.length > 0 && <section className="detail-section"><span className="eyebrow">Words from guests</span><h2>Reviews</h2><div className="review-grid">
          {reviews.map((review) => <article className="review-card" key={review.id}><StarRating count={review.rating} />{review.title && <h3>{review.title}</h3>}<p>{review.comment}</p>{(review.author?.name || review.verifiedStay) && <small>{review.author?.name || ''}{review.author?.name && review.verifiedStay ? ' · ' : ''}{review.verifiedStay ? 'Verified stay' : ''}</small>}</article>)}
        </div></section>}
      </div>

      <div className="hd-mobilebar" aria-label="Booking shortcut">
        <div><small>{selectedRoom?.roomName || 'Choose a room'}</small><strong>{displayedQuote ? inr(displayedQuote.totalAmount) : 'See live price'}</strong></div>
        <button type="button" onClick={displayedQuote ? continueToCheckout : focusBookingForm}>
          {displayedQuote ? 'Proceed to Book' : 'Choose dates'}
        </button>
      </div>
    </article>
  );
}