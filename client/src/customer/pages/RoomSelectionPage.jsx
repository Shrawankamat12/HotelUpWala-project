import { ArrowRight, CalendarDays } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import EmptyState from "../../components/ui/EmptyState.jsx";
import ErrorState from "../../components/ui/ErrorState.jsx";
import { PageLoader } from "../../components/ui/LoadingState.jsx";
import RoomGuestSelector from "../../components/ui/RoomGuestSelector.jsx";
import { publicApi } from "../../services/publicService.js";
import { addDays, extractError, todayISO } from "../../utils/format.js";
import { dayAfter, openDatePicker } from "../../utils/datePicker.js";
import { parseRoomGuests, roomGuestSearchParams } from "../utils/roomGuests.js";
import { valueOf } from "../utils/customerUtils.js";
import { CustomerFrame } from "../components/CustomerFrame.jsx";

export function RoomSelectionPage() {
  const { idOrSlug } = useParams();
  const [searchParams] = useSearchParams();
  const [dates, setDates] = useState(() => {
    const party = {
      rooms: searchParams.get("rooms") || "1",
      adults: searchParams.get("adults") || "2",
      children: searchParams.get("children") || "0",
    };
    return {
      checkIn: searchParams.get("checkIn") || "",
      checkOut: searchParams.get("checkOut") || "",
      roomGuests: parseRoomGuests(searchParams.get("roomGuests"), party),
    };
  });
  const [hotel, setHotel] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const checkInRef = useRef(null);
  const checkOutRef = useRef(null);
  const loadHotel = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const party = roomGuestSearchParams(dates.roomGuests);
      setHotel(
        await publicApi.hotelDetails(
          idOrSlug,
          dates.checkIn && dates.checkOut
            ? { checkIn: dates.checkIn, checkOut: dates.checkOut, ...party }
            : {},
        ),
      );
    } catch (err) {
      setError(extractError(err, "Room availability could not be loaded."));
    } finally {
      setLoading(false);
    }
  }, [dates, idOrSlug]);
  useEffect(() => {
    loadHotel();
  }, [loadHotel]);

  const submitDates = (event) => {
    event.preventDefault();
    if (!dates.checkIn || !dates.checkOut || dates.checkOut <= dates.checkIn) {
      toast.error("Choose valid check-in and check-out dates.");
      return;
    }
    const query = new URLSearchParams({
      checkIn: dates.checkIn,
      checkOut: dates.checkOut,
      ...roomGuestSearchParams(dates.roomGuests),
    });
    navigate(`/hotels/${idOrSlug}/rooms?${query}`, { replace: true });
  };
  const openCheckout = (room) => {
    if (!dates.checkIn || !dates.checkOut || dates.checkOut <= dates.checkIn) {
      toast.error(
        "Choose your dates first so we can check availability and quote the stay.",
      );
      return;
    }
    const hotelId = hotel?.id || hotel?._id;
    const roomId = valueOf(room);
    if (!hotelId || !roomId) {
      toast.error(
        "This room is missing its booking reference. Please try another stay.",
      );
      return;
    }
    const query = new URLSearchParams({
      hotelId,
      roomId,
      checkIn: dates.checkIn,
      checkOut: dates.checkOut,
      ...roomGuestSearchParams(dates.roomGuests),
    });
    navigate(`/checkout?${query}`);
  };

  if (loading)
    return <PageLoader message="Checking rooms and availability..." />;
  if (error)
    return (
      <CustomerFrame title="Choose a room">
        <ErrorState message={error} onRetry={loadHotel} />
      </CustomerFrame>
    );
  return (
    <CustomerFrame
      eyebrow="Make it your stay"
      title={`Choose a room at ${hotel?.hotelName || "your hotel"}`}
      description="Availability and prices are checked against the hotel's current inventory."
    >
      <form className="search-panel huw-search-bar search-panel-compact stay-dates-form" onSubmit={submitDates}>
        <div className="search-field">
          <label htmlFor="room-checkin-input">Check in</label>
          <div className="search-input-wrap">
            <CalendarDays size={16} className="search-field-icon" aria-hidden="true" />
            <input
              className="huw-input"
              id="room-checkin-input"
              ref={checkInRef}
              type="date"
              min={todayISO()}
              value={dates.checkIn}
              onChange={(e) => {
                const checkIn = e.target.value;
                setDates((current) => ({
                  ...current,
                  checkIn,
                  checkOut: current.checkOut && current.checkOut <= checkIn ? "" : current.checkOut,
                }));
                if (checkOutRef.current) checkOutRef.current.min = dayAfter(checkIn);
                openDatePicker(checkOutRef.current);
              }}
              onClick={(e) => openDatePicker(e.currentTarget)}
              required
            />
          </div>
        </div>
        <div className="search-field">
          <label htmlFor="room-checkout-input">Check out</label>
          <div className="search-input-wrap">
            <CalendarDays size={16} className="search-field-icon" aria-hidden="true" />
            <input
              className="huw-input"
              id="room-checkout-input"
              ref={checkOutRef}
              type="date"
              min={dates.checkIn ? dayAfter(dates.checkIn) : addDays(1)}
              value={dates.checkOut}
              onChange={(e) => setDates((current) => ({ ...current, checkOut: e.target.value }))}
              onClick={(e) => openDatePicker(e.currentTarget)}
              required
            />
          </div>
        </div>
        <RoomGuestSelector
          compact
          roomGuests={dates.roomGuests}
          onChange={(roomGuests) => setDates((current) => ({ ...current, roomGuests }))}
        />
        <button className="huw-btn search-submit search-gold-btn" type="submit">
          Check dates
        </button>
      </form>
      {!dates.checkIn || !dates.checkOut ? (
        <div className="customer-note">
          <CalendarDays size={18} /> Select dates to see accurate availability
          and continue to a server-priced quote.
        </div>
      ) : null}
      {hotel?.rooms?.length ? (
        <div className="customer-room-list">
          {hotel.rooms.map((room) => (
            <article
              className="customer-room-card"
              key={valueOf(room) || room.roomName}
            >
              <div>
                <span className="eyebrow">
                  {room.mealPlan?.replace(/_/g, " ") || "Room"}
                </span>
                <h2>{room.roomName}</h2>
                {room.roomDescription && <p>{room.roomDescription}</p>}
                <p className="room-meta">
                  {[
                    room.bedType,
                    room.maxGuests && `Up to ${room.maxGuests} guests`,
                    room.roomSize,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                {room.amenities?.length > 0 && (
                  <p className="room-meta">{room.amenities.join(" · ")}</p>
                )}
              </div>
              <div className="customer-room-action">
                {room.available === false ? (
                  <span className="unavailable">
                    Unavailable for these dates
                  </span>
                ) : room.available === true ? (
                  <span className="available">{room.roomsLeft} rooms left</span>
                ) : (
                  <span className="customer-muted">
                    Choose dates for availability
                  </span>
                )}
                <button
                  type="button"
                  className="huw-btn"
                  disabled={room.available === false}
                  onClick={() => openCheckout(room)}
                >
                  Select room <ArrowRight size={15} />
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <EmptyState
          title="No rooms are listed"
          description="This property has no bookable rooms at the moment."
          action={
            <Link className="huw-btn line" to={`/hotels/${idOrSlug}`}>
              Back to hotel
            </Link>
          }
        />
      )}
    </CustomerFrame>
  );
}
