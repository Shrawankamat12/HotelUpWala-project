import { Heart } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import EmptyState from "../../components/ui/EmptyState.jsx";
import ErrorState from "../../components/ui/ErrorState.jsx";
import HotelCard from "../../components/ui/HotelCard.jsx";
import { PageLoader } from "../../components/ui/LoadingState.jsx";
import { customerService } from "../../services/customerService.js";
import { extractError } from "../../utils/format.js";
import { valueOf, listOf } from "../utils/customerUtils.js";
import { CustomerFrame } from "../components/CustomerFrame.jsx";

export function WishlistPage() {
  const [hotels, setHotels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setHotels(listOf(await customerService.wishlist({ page: 1, limit: 50 })));
    } catch (err) {
      setError(extractError(err, "Your wishlist could not be loaded."));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  const remove = async (hotel) => {
    const id = valueOf(hotel);
    try {
      await customerService.removeWishlist(id);
      setHotels((items) => items.filter((x) => valueOf(x) !== id));
      toast.success("Removed from your wishlist.");
    } catch (err) {
      toast.error(extractError(err, "Could not remove this hotel."));
    }
  };
  return (
    <CustomerFrame
      title="Saved stays"
      description="Your wishlist is private to your account."
    >
      {loading ? (
        <PageLoader message="Loading saved stays..." />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : hotels.length ? (
        <div className="hotel-grid">
          {hotels.map((hotel) => (
            <div className="wishlist-hotel" key={valueOf(hotel)}>
              <HotelCard hotel={hotel} />
              <button
                className="huw-btn line wishlist-remove"
                type="button"
                onClick={() => remove(hotel)}
              >
                <Heart size={15} /> Remove saved stay
              </button>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState
          title="Your wishlist is empty"
          description="Save stays that catch your eye and find them here."
          action={
            <Link className="huw-btn" to="/hotels">
              Explore hotels
            </Link>
          }
        />
      )}
    </CustomerFrame>
  );
}
