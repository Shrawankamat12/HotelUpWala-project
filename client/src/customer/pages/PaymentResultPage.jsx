import { CalendarDays, Check, CircleHelp, CreditCard } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import ErrorState from "../../components/ui/ErrorState.jsx";
import { PageLoader } from "../../components/ui/LoadingState.jsx";
import PriceBreakdown from "../../components/ui/PriceBreakdown.jsx";
import StatusBadge from "../../components/ui/StatusBadge.jsx";
import { bookingService } from "../../services/bookingService.js";
import { extractError, formatDate, formatDateTime } from "../../utils/format.js";
import { bookingPath } from "../utils/customerUtils.js";
import { CustomerFrame } from "../components/CustomerFrame.jsx";
import { loadRazorpayScript } from "../utils/payment.js";

export function PaymentResultPage() {
  const { bookingId } = useParams();
  const location = useLocation();
  const [booking, setBooking] = useState(null);
  const [payment, setPayment] = useState(location.state?.payment || null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [autoStarted, setAutoStarted] = useState(false);
  const [needsQuoteConfirmation, setNeedsQuoteConfirmation] = useState(
    Boolean(location.state?.priceChanged),
  );
  const loadBooking = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setBooking(await bookingService.detail(bookingId));
    } catch (err) {
      setError(extractError(err, "Booking status could not be confirmed."));
    } finally {
      setLoading(false);
    }
  }, [bookingId]);
  useEffect(() => {
    loadBooking();
  }, [loadBooking]);

  const startRazorpay = useCallback(
    async (order) => {
      if (!order?.keyId || !order?.orderId || order.gateway === "mock") {
        setMessage(
          "No live Razorpay checkout is available for this booking. Its payment status remains pending until the server confirms payment.",
        );
        return;
      }
      setBusy(true);
      setMessage("");
      try {
        const loaded = await loadRazorpayScript();
        if (!loaded || !window.Razorpay) {
          setMessage(
            "Razorpay checkout could not be loaded. No payment was confirmed; your booking remains payment pending.",
          );
          return;
        }
        const checkout = new window.Razorpay({
          key: order.keyId,
          amount: order.amount ?? order.amountPaise,
          currency: order.currency || "INR",
          name: "HotelUpWala",
          description: `${order.bookingNumber || booking?.bookingNumber || "Hotel booking"}`,
          order_id: order.orderId,
          prefill: {
            name: booking?.guestDetails?.primary?.name,
            email: booking?.guestDetails?.primary?.email,
            contact: booking?.guestDetails?.primary?.mobile,
          },
          handler: async (response) => {
            setBusy(true);
            try {
              await bookingService.verifyPayment(response);
              setMessage(
                "Payment details were verified by the booking server.",
              );
              await loadBooking();
            } catch (err) {
              setMessage(
                `The gateway returned a payment response, but the server has not confirmed it: ${extractError(err, "Verification is pending.")}`,
              );
              await loadBooking();
            } finally {
              setBusy(false);
            }
          },
          modal: {
            ondismiss: async () => {
              try {
                await bookingService.reportFailure({
                  orderId: order.orderId,
                  reason: "Checkout closed before completion",
                });
              } catch {
                /* gateway status remains authoritative */
              }
              setMessage(
                "Checkout was closed. No successful payment was confirmed; check the booking status before retrying.",
              );
              await loadBooking();
            },
          },
          theme: { color: "#102A43" },
        });
        checkout.on("payment.failed", async (response) => {
          try {
            await bookingService.reportFailure({
              orderId: order.orderId,
              reason: response.error?.description || "Payment declined",
            });
          } catch {
            /* the server may already have received the gateway callback */
          }
          setMessage(
            "The gateway reported a failed payment. The booking is not confirmed.",
          );
          await loadBooking();
        });
        checkout.open();
      } catch (err) {
        setMessage(
          extractError(
            err,
            "Checkout did not start. No payment was confirmed.",
          ),
        );
      } finally {
        setBusy(false);
      }
    },
    [booking, loadBooking],
  );

  useEffect(() => {
    if (
      payment &&
      payment.gateway !== "mock" &&
      payment.keyId &&
      payment.orderId &&
      !autoStarted &&
      !needsQuoteConfirmation
    ) {
      setAutoStarted(true);
      startRazorpay(payment);
    }
  }, [autoStarted, needsQuoteConfirmation, payment, startRazorpay]);

  const runMock = async (outcome = "captured", method = "upi") => {
    if (!payment?.orderId) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const simulated = await bookingService.mockCheckout({
        orderId: payment.orderId,
        outcome,
        method,
      });
      if (simulated.status !== "captured" || !simulated.razorpay_signature) {
        await bookingService.reportFailure({
          orderId: payment.orderId,
          reason:
            simulated.reason || "Mock gateway reported a declined payment",
        });
        setMessage(
          "The mock gateway reported a failed payment. Your booking remains payment pending so you can retry before the hold expires.",
        );
        await loadBooking();
        return;
      }
      await bookingService.verifyPayment(simulated);
      setMessage(
        "Development mock checkout was verified by the server. No real money was charged.",
      );
      await loadBooking();
    } catch (err) {
      setError(extractError(err, "Mock checkout did not complete."));
      setMessage(
        "No verified payment was received. The booking status has not been changed by this screen.",
      );
    } finally {
      setBusy(false);
    }
  };
  const retryOrder = async () => {
    setBusy(true);
    setError("");
    try {
      const nextPayment = await bookingService.createPaymentOrder(bookingId);
      setPayment(nextPayment);
      setAutoStarted(false);
      if (nextPayment.gateway === "mock")
        setMessage(
          "Development mock checkout is ready. It will not charge real money.",
        );
    } catch (err) {
      setError(extractError(err, "A payment order could not be created."));
    } finally {
      setBusy(false);
    }
  };
  const acceptCurrentQuote = async () => {
    setNeedsQuoteConfirmation(false);
    if (payment?.gateway === "mock") {
      setMessage(
        "Current server quote accepted. The next step is a development-only mock checkout.",
      );
    } else if (payment?.keyId && payment?.orderId) {
      await startRazorpay(payment);
    } else if (!payment && status === "payment_pending") {
      await retryOrder();
    }
  };

  if (loading && !booking)
    return <PageLoader message="Checking your booking and payment status..." />;
  if (error && !booking)
    return (
      <CustomerFrame title="Payment status">
        <ErrorState message={error} onRetry={loadBooking} />
      </CustomerFrame>
    );
  const status = booking?.bookingStatus;
  const confirmed = status === "confirmed" || status === "completed";
  const awaiting = status === "pending";
  const paid = booking?.paymentStatus === "paid";
  return (
    <CustomerFrame
      eyebrow="Booking status"
      title={
        confirmed
          ? "Your stay is confirmed"
          : awaiting
            ? "Payment received · awaiting hotel confirmation"
            : "Payment and booking status"
      }
      description={
        booking?.bookingNumber
          ? `Booking ${booking.bookingNumber}`
          : "The server is the source of truth for payment and confirmation."
      }
    >
      {error && <ErrorState message={error} onRetry={loadBooking} />}
      <div
        className={`customer-status-panel ${confirmed ? "is-confirmed" : awaiting ? "is-pending" : ""}`}
      >
        <div className="customer-status-icon">
          {confirmed ? (
            <Check size={26} />
          ) : awaiting ? (
            <CalendarDays size={26} />
          ) : (
            <CreditCard size={26} />
          )}
        </div>
        <div>
          <h2>
            {confirmed
              ? "Confirmed by the hotel"
              : awaiting
                ? "Waiting for hotel confirmation"
                : "Payment pending"}
          </h2>
          <p>
            {confirmed
              ? "Your payment and booking are confirmed on the server."
              : awaiting
                ? "Payment has been received and the hotel still needs to confirm this booking."
                : paid
                  ? "Payment is recorded; booking confirmation is still being processed."
                  : "No successful payment has been confirmed. Do not treat this booking as paid."}
          </p>
          <div className="customer-inline">
            <StatusBadge status={status} type="booking" />
            <span>Payment: {booking?.paymentStatus || "unknown"}</span>
          </div>
        </div>
      </div>
      {message && (
        <div className="customer-note">
          <CircleHelp size={18} /> {message}
        </div>
      )}
      {busy && (
        <p className="customer-muted">
          Waiting for the payment provider / booking service…
        </p>
      )}
      {location.state?.priceChanged && (
        <div className="customer-note">
          The server created this booking using a different total than the quote
          you just reviewed. Review the current booking total below and accept
          it before continuing.
        </div>
      )}
      {(location.state?.quote || booking?.price) && (
        <div className="customer-panel customer-summary">
          <span className="eyebrow">
            {location.state?.quote
              ? "Current server quote · INR"
              : "Booking price snapshot · INR"}
          </span>
          <h2>{location.state?.quote?.hotelName || booking?.hotel?.name}</h2>
          <p>
            {location.state?.quote?.roomName || booking?.room?.name} ·{" "}
            {formatDate(location.state?.quote?.checkIn || booking?.checkIn)} –{" "}
            {formatDate(location.state?.quote?.checkOut || booking?.checkOut)}
          </p>
          <PriceBreakdown
            quote={
              location.state?.quote || {
                ...booking.price,
                rooms: booking.roomQuantity,
                nights: booking.nights,
              }
            }
          />
        </div>
      )}
      {needsQuoteConfirmation && (
        <button
          className="huw-btn"
          type="button"
          disabled={busy}
          onClick={acceptCurrentQuote}
        >
          Accept current price &amp; continue
        </button>
      )}
      {import.meta.env.DEV &&
        payment?.gateway === "mock" &&
        status === "payment_pending" &&
        !needsQuoteConfirmation && (
          <div className="customer-panel mock-checkout-panel">
            <span className="eyebrow">Development mock gateway</span>
            <h2>No real payment is collected</h2>
            <p>
              This server-provided mock order uses the real HMAC verification
              flow.
              {payment.holdExpiresAt
                ? ` Hold expires at ${formatDateTime(payment.holdExpiresAt)}.`
                : ""}
            </p>
            <div className="customer-actions">
              <button
                className="huw-btn"
                type="button"
                disabled={busy}
                onClick={() => runMock("captured", "upi")}
              >
                {busy ? "Checking…" : "Simulate payment success (UPI)"}
              </button>
              <button
                className="huw-btn line"
                type="button"
                disabled={busy}
                onClick={() => runMock("failed", "upi")}
              >
                Simulate payment failure
              </button>
            </div>
          </div>
        )}
      {!payment && status === "payment_pending" && !needsQuoteConfirmation && (
        <button
          className="huw-btn"
          type="button"
          disabled={busy}
          onClick={retryOrder}
        >
          {busy ? "Preparing…" : "Prepare a payment order"}
        </button>
      )}
      {payment?.gateway &&
        payment.gateway !== "mock" &&
        status === "payment_pending" &&
        !needsQuoteConfirmation && (
          <button
            className="huw-btn line"
            type="button"
            disabled={busy}
            onClick={() => startRazorpay(payment)}
          >
            Open Razorpay checkout
          </button>
        )}
      <div className="customer-actions">
        <Link
          className="huw-btn line"
          to={booking ? bookingPath(booking) : "/bookings"}
        >
          View booking details
        </Link>
        <Link className="subtle-link" to="/bookings">
          All my bookings
        </Link>
      </div>
    </CustomerFrame>
  );
}
