import { ArrowRight, CalendarDays, MapPin } from "lucide-react";
import { Link } from "react-router-dom";
import StatusBadge from "../../components/ui/StatusBadge.jsx";
import { formatDate, inr } from "../../utils/format.js";
import { bookingPath } from "../utils/customerUtils.js";
import { customerImageUrl } from "../utils/media.js";

export function BookingCard({ booking }) {
  const image = customerImageUrl(booking.hotel?.image);
  return (
    <article className="customer-booking-card">
      {image && <img src={image} alt="" />}
      <div className="customer-booking-main">
        <div className="customer-inline">
          <StatusBadge status={booking.bookingStatus} type="booking" />
          <span>{booking.bookingNumber}</span>
        </div>
        <h2>{booking.hotel?.name || "Hotel booking"}</h2>
        <p>
          <MapPin size={15} />{" "}
          {[booking.hotel?.city, booking.hotel?.address?.line1]
            .filter(Boolean)
            .join(", ") || "Location on booking details"}
        </p>
        <p>
          <CalendarDays size={15} /> {formatDate(booking.checkIn)} –{" "}
          {formatDate(booking.checkOut)} · {booking.nights} night
          {booking.nights === 1 ? "" : "s"} · {booking.roomQuantity} room
          {booking.roomQuantity === 1 ? "" : "s"}
        </p>
      </div>
      <div className="customer-booking-side">
        <strong>{inr(booking.price?.totalAmount)}</strong>
        <Link className="huw-btn line sm" to={bookingPath(booking)}>
          View booking <ArrowRight size={14} />
        </Link>
      </div>
    </article>
  );
}
