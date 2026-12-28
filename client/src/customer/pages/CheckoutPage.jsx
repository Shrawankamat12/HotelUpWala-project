import { ArrowLeft, Check, ShieldCheck } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import ErrorState from "../../components/ui/ErrorState.jsx";
import { PageLoader } from "../../components/ui/LoadingState.jsx";
import PriceBreakdown from "../../components/ui/PriceBreakdown.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { bookingService } from "../../services/bookingService.js";
import { extractError, formatDate, inr, uuidKey } from "../../utils/format.js";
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
  const [appliedCoupon, setAppliedCoupon] = useState("");
  const [couponError, setCouponError] = useState("");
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
        setAppliedCoupon(coupon.trim().toUpperCase());
        setCouponError("");
        return next;
      } catch (err) {
        const message = extractError(err, "The hotel could not provide a quote for these dates.");
        // A rejected coupon must not wipe the price and form already on screen.
        if (coupon.trim()) setCouponError(message);
        else {
          setError(message);
          setQuote(null);
        }
        return null;
      } finally {
        setLoadingQuote(false);
      }
    },
    [params, validParams],
  );
  useEffect(() => {
    const fromLink = (searchParams.get("coupon") || "").toUpperCase();
    requestQuote(fromLink).then((next) => {
      if (!next && fromLink) requestQuote("");
    });
  }, [requestQuote]);

  const submitBooking = async (event) => {
    event.preventDefault();
    if (!quote || submitting) return;
    if (couponCode.trim().toUpperCase() !== appliedCoupon) {
      setCouponError("Apply this code or clear it before continuing.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      // Requote immediately before creation; booking creation still recalculates authoritatively on the server.
      const latestQuote = await bookingService.quote({
        ...params,
        ...(appliedCoupon ? { couponCode: appliedCoupon } : {}),
      });
      setQuote(latestQuote);
      const result = await bookingService.create(
        {
          ...params,
          ...(appliedCoupon ? { couponCode: appliedCoupon } : {}),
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
      toast.success("Coupon applied");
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
  const guestField = (label, key, props) => (
    <label>
      {label}
      <input
        className="huw-input"
        value={guest[key]}
        onChange={(e) => setGuest({ ...guest, [key]: e.target.value })}
        required
        {...props}
      />
    </label>
  );

  return (
    <CustomerFrame
      title="Review your stay"
      description="Check your dates, add guest details, then pay to book."
      actions={
        <Link className="subtle-link" to={`/hotels/${params.hotelId}/rooms?${new URLSearchParams(params)}`}>
          <ArrowLeft size={15} /> Change room
        </Link>
      }
    >
      <ol className="checkout-steps" aria-label="Booking progress">
        <li className="done"><Check size={14} /> Room selected</li>
        <li className="now" aria-current="step">Your details</li>
        <li>Payment</li>
      </ol>
      {error && <ErrorState message={error} onRetry={() => requestQuote(appliedCoupon)} />}
      {loadingQuote && !quote ? (
        <PageLoader message="Getting the latest price..." />
      ) : (
        quote && (
          <div className="customer-columns checkout-page">
            <form className="customer-panel customer-form" onSubmit={submitBooking}>
              <h2>Who is checking in?</h2>
              {guestField("Full name (as on ID)", "name", { autoComplete: "name", minLength: 2 })}
              <div className="customer-form-grid">
                {guestField("Email", "email", { type: "email", autoComplete: "email" })}
                {guestField("Mobile", "mobile", { type: "tel", autoComplete: "tel" })}
              </div>
              <label>
                Special requests (optional)
                <textarea
                  className="huw-textarea"
                  maxLength="500"
                  rows="3"
                  placeholder="Late check-in, high floor, twin beds..."
                  value={guest.specialRequests || ""}
                  onChange={(e) => setGuest({ ...guest, specialRequests: e.target.value })}
                />
              </label>
              <button className="huw-btn checkout-cta" type="submit" disabled={submitting || loadingQuote}>
                {submitting ? "Creating booking…" : `Continue to pay ${inr(quote.totalAmount)}`}
              </button>
              <p className="checkout-assure">
                <ShieldCheck size={16} />
                {quote.holdMinutes
                  ? `Your room is held for ${quote.holdMinutes} minutes while you pay.`
                  : "You will review the payment on the next step."}
              </p>
            </form>
            <aside className="customer-panel customer-summary">
              <h2>{quote.hotelName}</h2>
              <p>{quote.roomName}</p>
              <div className="checkout-dates">
                <div><span>Check-in</span><strong>{formatDate(quote.checkIn)}</strong></div>
                <div><span>Check-out</span><strong>{formatDate(quote.checkOut)}</strong></div>
              </div>
              <p>
                {quote.nights} night{quote.nights === 1 ? "" : "s"}, {quote.rooms} room{quote.rooms === 1 ? "" : "s"},{" "}
                {quote.adults} adult{quote.adults === 1 ? "" : "s"}
                {quote.children ? `, ${quote.children} ${quote.children === 1 ? "child" : "children"}` : ""}
              </p>
              <form className="coupon-form" onSubmit={applyCoupon}>
                <label htmlFor="coupon">Coupon code</label>
                <div>
                  <input
                    id="coupon"
                    className="huw-input"
                    placeholder="Enter code"
                    value={couponCode}
                    onChange={(e) => { setCouponCode(e.target.value.toUpperCase()); setCouponError(""); }}
                    maxLength="24"
                  />
                  <button className="huw-btn line" type="submit" disabled={loadingQuote}>
                    {loadingQuote ? "Checking…" : "Apply"}
                  </button>
                </div>
                {couponError && <p className="danger-text" role="alert">{couponError}</p>}
              </form>
              {quote.discount > 0 && (
                <p className="checkout-saving">You save {inr(quote.discount)} on this stay</p>
              )}
              <PriceBreakdown quote={quote} />
              {quote.cancellationPolicy?.description && (
                <div className="customer-subsection">
                  <h3>Cancellation policy</h3>
                  <p>{quote.cancellationPolicy.description}</p>
                </div>
              )}
            </aside>
          </div>
        )
      )}
    </CustomerFrame>
  );
}