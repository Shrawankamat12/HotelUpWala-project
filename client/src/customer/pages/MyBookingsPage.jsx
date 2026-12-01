import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import EmptyState from "../../components/ui/EmptyState.jsx";
import ErrorState from "../../components/ui/ErrorState.jsx";
import { PageLoader } from "../../components/ui/LoadingState.jsx";
import { bookingService } from "../../services/bookingService.js";
import { extractError } from "../../utils/format.js";
import { listOf, bookingIdFrom } from "../utils/customerUtils.js";
import { CustomerFrame } from "../components/CustomerFrame.jsx";
import { BookingCard } from "../components/BookingCard.jsx";

export function MyBookingsPage() {
  const [status, setStatus] = useState("all");
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setItems(
        listOf(await bookingService.list({ page: 1, limit: 50, status })),
      );
    } catch (err) {
      setError(extractError(err, "Your bookings could not be loaded."));
    } finally {
      setLoading(false);
    }
  }, [status]);
  useEffect(() => {
    load();
  }, [load]);
  return (
    <CustomerFrame
      title="My bookings"
      description="See the current server status and details for every stay."
    >
      <div className="tabs" role="tablist" aria-label="Booking filter tabs">
        {[
          ["all", "All"],
          ["upcoming", "Upcoming"],
          ["completed", "Completed"],
          ["cancelled", "Cancelled"],
          ["pending_payment", "Payment pending"],
        ].map(([value, label]) => (
          <button
            key={value}
            type="button"
            className={status === value ? "on" : ""}
            onClick={() => setStatus(value)}
          >
            {label}
          </button>
        ))}
      </div>
      {loading ? (
        <PageLoader message="Loading your bookings..." />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : items.length ? (
        <div className="customer-booking-list">
          {items.map((item) => (
            <BookingCard key={bookingIdFrom(item)} booking={item} />
          ))}
        </div>
      ) : (
        <EmptyState
          title="No bookings here yet"
          description="Your bookings will appear here once they are created."
          action={
            <Link className="huw-btn" to="/hotels">
              Find a stay
            </Link>
          }
        />
      )}
    </CustomerFrame>
  );
}
