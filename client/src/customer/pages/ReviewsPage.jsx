import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import EmptyState from "../../components/ui/EmptyState.jsx";
import ErrorState from "../../components/ui/ErrorState.jsx";
import { PageLoader } from "../../components/ui/LoadingState.jsx";
import StatusBadge from "../../components/ui/StatusBadge.jsx";
import { customerService } from "../../services/customerService.js";
import { extractError, formatDate, formatDateTime } from "../../utils/format.js";
import { valueOf, listOf } from "../utils/customerUtils.js";
import { CustomerFrame } from "../components/CustomerFrame.jsx";

export function ReviewsPage() {
  const [eligible, setEligible] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [selected, setSelected] = useState("");
  const [form, setForm] = useState({ rating: 5, title: "", comment: "" });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [canReview, mine] = await Promise.all([
        customerService.eligibleBookings(),
        customerService.myReviews(),
      ]);
      setEligible(listOf(canReview));
      setReviews(listOf(mine));
      setSelected((current) => current || valueOf(listOf(canReview)[0]));
    } catch (err) {
      setError(extractError(err, "Reviews could not be loaded."));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await customerService.createReview({
        bookingId: selected,
        rating: Number(form.rating),
        title: form.title,
        comment: form.comment,
      });
      toast.success("Your review was submitted for moderation.");
      setForm({ rating: 5, title: "", comment: "" });
      await load();
    } catch (err) {
      setError(extractError(err, "Review could not be submitted."));
    } finally {
      setBusy(false);
    }
  };
  if (loading) return <PageLoader message="Loading your reviews..." />;
  return (
    <CustomerFrame
      title="Reviews"
      description="Reviews are available for completed stays you have not reviewed before."
    >
      {error && <ErrorState message={error} onRetry={load} />}
      {eligible.length > 0 ? (
        <form
          className="customer-panel customer-form review-form"
          onSubmit={submit}
        >
          <h2>Review a completed stay</h2>
          <label>
            Stay
            <select
              className="huw-select"
              value={selected}
              onChange={(e) => setSelected(e.target.value)}
            >
              {eligible.map((item) => (
                <option key={valueOf(item)} value={valueOf(item)}>
                  {item.bookingNumber} · {item.hotelName} ·{" "}
                  {formatDate(item.checkOut)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Rating
            <select
              className="huw-select"
              value={form.rating}
              onChange={(e) => setForm({ ...form, rating: e.target.value })}
            >
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>
                  {n} star{n === 1 ? "" : "s"}
                </option>
              ))}
            </select>
          </label>
          <label>
            Title (optional)
            <input
              className="huw-input"
              maxLength="120"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </label>
          <label>
            Your experience
            <textarea
              className="huw-textarea"
              rows="5"
              minLength="10"
              maxLength="2000"
              value={form.comment}
              onChange={(e) => setForm({ ...form, comment: e.target.value })}
              required
            />
          </label>
          <button
            className="huw-btn"
            type="submit"
            disabled={busy || !selected}
          >
            {busy ? "Submitting…" : "Submit review"}
          </button>
        </form>
      ) : (
        <EmptyState
          title="No stays to review"
          description="A completed, eligible booking will appear here once it is ready for a review."
        />
      )}
      <section className="customer-subsection">
        <h2>Your submitted reviews</h2>
        {reviews.length ? (
          <div className="customer-review-list">
            {reviews.map((item) => (
              <article
                className="customer-panel review-card"
                key={valueOf(item)}
              >
                <div className="customer-inline">
                  <span
                    className="review-stars"
                    aria-label={`${item.rating} out of 5 stars`}
                  >
                    {"★".repeat(item.rating)}
                    {"☆".repeat(5 - item.rating)}
                  </span>
                  <StatusBadge status={item.status} />
                </div>
                <h3>{item.title || "Your review"}</h3>
                <p>{item.comment}</p>
                <time>{formatDateTime(item.createdAt)}</time>
              </article>
            ))}
          </div>
        ) : (
          <p className="customer-muted">No reviews submitted yet.</p>
        )}
      </section>
    </CustomerFrame>
  );
}
