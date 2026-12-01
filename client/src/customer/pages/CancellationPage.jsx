import { ArrowLeft } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import ErrorState from "../../components/ui/ErrorState.jsx";
import { PageLoader } from "../../components/ui/LoadingState.jsx";
import { bookingService } from "../../services/bookingService.js";
import { extractError, inr } from "../../utils/format.js";
import { bookingPath } from "../utils/customerUtils.js";
import { CustomerFrame } from "../components/CustomerFrame.jsx";

export function CancellationPage() {
  const { id } = useParams();
  const [booking, setBooking] = useState(null);
  const [preview, setPreview] = useState(null);
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [details, cancellation] = await Promise.all([
        bookingService.detail(id),
        bookingService.cancellationPreview(id),
      ]);
      setBooking(details);
      setPreview(cancellation);
    } catch (err) {
      setError(extractError(err, "Cancellation options could not be loaded."));
    } finally {
      setLoading(false);
    }
  }, [id]);
  useEffect(() => {
    load();
  }, [load]);
  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (
        preview?.cancellable ||
        booking?.bookingStatus === "payment_pending"
      ) {
        await bookingService.cancel(id, reason);
        toast.success("Cancellation was processed by the booking service.");
      } else if (preview?.canRequest) {
        await bookingService.requestCancel(id, reason);
        toast.success("Cancellation request submitted.");
      } else {
        throw new Error(
          preview?.reason || "This booking cannot be cancelled online.",
        );
      }
      navigate(`/bookings/${id}`);
    } catch (err) {
      setError(extractError(err, "Cancellation could not be completed."));
    } finally {
      setBusy(false);
    }
  };
  if (loading)
    return <PageLoader message="Checking the cancellation policy..." />;
  if (error && !preview)
    return (
      <CustomerFrame title="Cancellation options">
        <ErrorState message={error} onRetry={load} />
      </CustomerFrame>
    );
  const canCancel =
    preview?.cancellable || booking?.bookingStatus === "payment_pending";
  const canRequest = !canCancel && preview?.canRequest;
  return (
    <CustomerFrame
      title="Cancellation options"
      description={booking?.bookingNumber}
    >
      <div className="customer-panel cancellation-panel">
        <h2>
          {canCancel
            ? "Cancellation preview"
            : canRequest
              ? "Request cancellation"
              : "Cancellation unavailable"}
        </h2>
        {preview?.policy?.description && <p>{preview.policy.description}</p>}
        {preview?.reason && (
          <div className="customer-note">{preview.reason}</div>
        )}
        {preview?.cancellable && (
          <div className="customer-facts">
            <span>
              Refund estimate
              <strong>
                {preview.refundPercent}% · {inr(preview.refundAmount)}
              </strong>
            </span>
            <span>
              Non-refundable platform fee
              <strong>{inr(preview.platformFeeNonRefundable)}</strong>
            </span>
            <span>
              Penalty<strong>{inr(preview.penaltyAmount)}</strong>
            </span>
          </div>
        )}
        {(canCancel || canRequest) && (
          <form className="customer-form" onSubmit={submit}>
            <label>
              {canRequest
                ? "Why are you requesting cancellation?"
                : "Reason for cancellation"}
              <textarea
                className="huw-textarea"
                rows="4"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                minLength={canRequest ? 10 : 3}
                maxLength={canRequest ? 500 : 300}
                required
              />
            </label>
            {error && <ErrorState message={error} />}
            <button
              className={`huw-btn ${canRequest ? "line" : "red"}`}
              type="submit"
              disabled={busy}
            >
              {busy
                ? "Submitting…"
                : canRequest
                  ? "Submit cancellation request"
                  : "Confirm cancellation"}
            </button>
          </form>
        )}
        <p className="customer-muted">
          Refunds and final status are determined by the booking service; the
          preview is an estimate based on the saved policy.
        </p>
        <Link className="subtle-link" to={bookingPath(booking)}>
          <ArrowLeft size={15} /> Back to booking
        </Link>
      </div>
    </CustomerFrame>
  );
}
