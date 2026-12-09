import { ArrowLeft } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import ErrorState from "../../components/ui/ErrorState.jsx";
import { PageLoader } from "../../components/ui/LoadingState.jsx";
import PriceBreakdown from "../../components/ui/PriceBreakdown.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { bookingService } from "../../services/bookingService.js";
import { extractError, formatDate, uuidKey } from "../../utils/format.js";
import { bookingIdFrom } from "../utils/customerUtils.js";
import { parseRoomGuests } from "../utils/roomGuests.js";
import { CustomerFrame } from "../components/CustomerFrame.jsx";

export function CheckoutPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const auth = useAuth("customer");
  const params = useMemo(
    () => ({
      hotelId: searchParams.get("hotelId") || "",
      roomId: searchParams.get("roomId") || "",
      checkIn: searchParams.get("checkIn") || "",
      checkOut: searchParams.get("checkOut") || "",
      adults: Number(searchParams.get("adults") || 2),
      children: Number(searchParams.get("children") || 0),
      rooms: Number(searchParams.get("rooms") || 1),
      roomGuests: parseRoomGuests(searchParams.get("roomGuests"), {
        adults: Number(searchParams.get("adults") || 2),
        children: Number(searchParams.get("children") || 0),
        rooms: Number(searchParams.get("rooms") || 1),
      }),
    }),
    [searchParams],
  );
  const [quote, setQuote] = useState(null);
  const [guest, setGuest] = useState({
    name: auth.user?.name || "",
    email: auth.user?.email || "",
    mobile: auth.user?.mobile || "",
  });
  const [couponCode, setCouponCode] = useState(() => (searchParams.get("coupon") || "").toUpperCase());
  const [loadingQuote, setLoadingQuote] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const validParams =
    params.hotelId && params.roomId && params.checkIn && params.checkOut;
  const idempotencyStorageKey = `huw-booking:${JSON.stringify(params)}`;
  const getIdempotencyKey = () => {
    let key = sessionStorage.getItem(idempotencyStorageKey);
    if (!key) {
      key = uuidKey();
      sessionStorage.setItem(idempotencyStorageKey, key);
    }
    return key;
  };

  useEffect(() => {
    if (auth.user)
      setGuest((current) => ({
        name: current.name || auth.user.name || "",
        email: current.email || auth.user.email || "",
        mobile: current.mobile || auth.user.mobile || "",
      }));
  }, [auth.user]);
  const requestQuote = useCallback(
    async (coupon = "") => {
      if (!validParams) {
        setError(
          "The selected room or travel dates are missing. Return to the hotel and choose a room again.",
        );
        setLoadingQuote(false);
        return null;
      }
      setLoadingQuote(true);
      setError("");
      try {
        const next = await bookingService.quote({
          ...params,
          ...(coupon.trim() ? { couponCode: coupon.trim().toUpperCase() } : {}),
        });
        setQuote(next);
        return next;
      } catch (err) {
        setError(
          extractError(
            err,
            "The hotel could not provide a quote for these dates.",
          ),
        );
        setQuote(null);
        return null;
      } finally {
        setLoadingQuote(false);
      }
    },
    [params, validParams],
  );
  useEffect(() => {
    requestQuote("");
  }, [requestQuote]);

  const submitBooking = async (event) => {
    event.preventDefault();
    if (!quote || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      // Requote immediately before creation; booking creation still recalculates authoritatively on the server.
      const latestQuote = await bookingService.quote({
        ...params,
        ...(couponCode.trim()
          ? { couponCode: couponCode.trim().toUpperCase() }
          : {}),
      });
      setQuote(latestQuote);
      const result = await bookingService.create(
        {
          ...params,
          ...(couponCode.trim()
            ? { couponCode: couponCode.trim().toUpperCase() }
            : {}),
          primaryGuest: {
            name: guest.name,
            email: guest.email,
            mobile: guest.mobile,
          },
          ...(guest.specialRequests?.trim()
            ? { specialRequests: guest.specialRequests.trim() }
            : {}),
        },
        getIdempotencyKey(),
      );
      if (result.quote) setQuote(result.quote);
      const booking = result.booking;
      const id = bookingIdFrom(booking);
      if (!id)
        throw new Error(
          "Booking response did not include a booking reference.",
        );
      const bookingAmount = booking.price?.totalAmount ?? booking.totalAmount;
      const priceChanged =
        bookingAmount !== undefined &&
        Number(bookingAmount) !== Number(latestQuote.totalAmount);
      navigate(`/payment/result/${id}`, {
        state: {
          payment: result.payment || null,
          quote: result.quote || latestQuote,
          bookingNumber: booking.bookingNumber,
          duplicate: result.duplicate,
          priceChanged,
        },
      });
    } catch (err) {
      setError(
        extractError(
          err,
          "We could not create this booking. Please review the quote and try again.",
        ),
      );
    } finally {
      setSubmitting(false);
    }
  };
  const applyCoupon = async (event) => {
    event.preventDefault();
    const updated = await requestQuote(couponCode);
    if (updated && couponCode.trim())
      toast.success("Coupon checked against the server quote.");
  };

  if (!validParams)
    return (
      <CustomerFrame title="Checkout">
        <ErrorState message="Your room selection is incomplete." />
        <Link className="huw-btn" to="/hotels">
          Find a stay
        </Link>
      </CustomerFrame>
    );
  return (
    <CustomerFrame
      eyebrow="Almost there"
      title="Review your stay"
      description="Your total comes from the hotel's current server quote; no prices are estimated in your browser."
      actions={
        <Link
          className="subtle-link"
          to={`/hotels/${params.hotelId}/rooms?${new URLSearchParams(params)}`}
        >
          <ArrowLeft size={15} /> Change room
        </Link>
      }
    >
      {error && (
        <ErrorState message={error} onRetry={() => requestQuote(couponCode)} />
      )}
      {loadingQuote ? (
        <PageLoader message="Getting the current room quote..." />
      ) : (
        quote && (
          <div className="customer-columns">
            <form
              className="customer-panel customer-form"
              onSubmit={submitBooking}
            >
              <h2>Guest details</h2>
              <label>
                Full name
                <input
                  className="huw-input"
                  autoComplete="name"
                  value={guest.name}
                  onChange={(e) => setGuest({ ...guest, name: e.target.value })}
                  minLength="2"
                  required
                />
              </label>
              <label>
                Email
                <input
                  className="huw-input"
                  type="email"
                  autoComplete="email"
                  value={guest.email}
                  onChange={(e) =>
                    setGuest({ ...guest, email: e.target.value })
                  }
                  required
                />
              </label>
              <label>
                Mobile
                <input
                  className="huw-input"
                  type="tel"
                  autoComplete="tel"
                  value={guest.mobile}
                  onChange={(e) =>
                    setGuest({ ...guest, mobile: e.target.value })
                  }
                  required
                />
              </label>
              <label>
                Special requests (optional)
                <textarea
                  className="huw-textarea"
                  maxLength="500"
                  rows="3"
                  onChange={(e) =>
                    setGuest({ ...guest, specialRequests: e.target.value })
                  }
                />
              </label>
              <button
                className="huw-btn"
                type="submit"
                disabled={submitting || !quote}
              >
                {submitting
                  ? "Creating booking…"
                  : "Create booking & continue to payment"}
              </button>
              <p className="customer-muted">
                The booking request is sent with an idempotency key, so retrying
                won't create a duplicate booking.
              </p>
            </form>
            <aside className="customer-panel customer-summary">
              <span className="eyebrow">Server quote · INR</span>
              <h2>{quote.hotelName}</h2>
              <p>
                {quote.roomName} · {formatDate(quote.checkIn)} –{" "}
                {formatDate(quote.checkOut)}
              </p>
              <p>
                {quote.nights} night{quote.nights === 1 ? "" : "s"} ·{" "}
                {quote.rooms} room{quote.rooms === 1 ? "" : "s"} ·{" "}
                {quote.adults} adults
                {quote.children ? ` · ${quote.children} children` : ""}
              </p>
              <form className="coupon-form" onSubmit={applyCoupon}>
                <label htmlFor="coupon">Coupon code</label>
                <div>
                  <input
                    id="coupon"
                    className="huw-input"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value)}
                    maxLength="24"
                  />
                  <button
                    className="huw-btn line"
                    type="submit"
                    disabled={loadingQuote}
                  >
                    Apply
                  </button>
                </div>
              </form>
              <PriceBreakdown quote={quote} />
              <p className="customer-muted">
                Quote validity and cancellation rules are set by the hotel and
                booking service.
              </p>
            </aside>
          </div>
        )
      )}
    </CustomerFrame>
  );
}
