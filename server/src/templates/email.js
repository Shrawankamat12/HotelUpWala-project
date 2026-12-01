// Plain-HTML email templates. Every dynamic value is HTML-escaped.
const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const wrap = (title, body) =>
  `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#334e68"><h2 style="color:#102a43">${esc(title)}</h2>${body}<hr style="border:none;border-top:1px solid #e5e9f0"><p style="font-size:12px;color:#829ab1">HotelUpWala</p></div>`;
const inr = (n) => `₹${Number(n).toLocaleString("en-IN")}`;
const d = (x) => new Date(x).toISOString().slice(0, 10);

export const otpEmail = ({ name, otp, minutes }) => ({
  subject: "Your HotelUpWala verification code",
  html: wrap(
    "Verify your email",
    `<p>Hi ${esc(name)},</p><p>Your verification code is:</p><p style="font-size:28px;letter-spacing:6px;font-weight:bold">${esc(otp)}</p><p>It expires in ${esc(minutes)} minutes. If you did not request it, ignore this email.</p>`,
  ),
});
export const resetPasswordEmail = ({ name, link, minutes }) => ({
  subject: "Reset your HotelUpWala password",
  html: wrap(
    "Password reset",
    `<p>Hi ${esc(name)},</p><p>Use the link below to choose a new password. It expires in ${esc(minutes)} minutes and works once.</p><p><a href="${esc(link)}">Reset password</a></p><p>If you did not request this, you can ignore this email.</p>`,
  ),
});
export const bookingConfirmedEmail = ({ name, b }) => ({
  subject: `Booking confirmed - ${b.bookingNumber}`,
  html: wrap(
    "Your booking is confirmed",
    `<p>Hi ${esc(name)},</p><p><b>${esc(b.hotelSnapshot?.hotelName)}</b>, ${esc(b.hotelSnapshot?.city)}</p><p>Check-in: ${d(b.checkIn)} &middot; Check-out: ${d(b.checkOut)}<br>${esc(b.roomQuantity)} x ${esc(b.priceSnapshot?.roomName)} &middot; ${esc(b.adults)} adults, ${esc(b.children)} children</p><p>Total paid: <b>${inr(b.totalAmount)}</b><br>Booking number: <b>${esc(b.bookingNumber)}</b></p>`,
  ),
});
export const bookingPendingVendorEmail = ({ name, b }) => ({
  subject: `Payment received - awaiting hotel confirmation (${b.bookingNumber})`,
  html: wrap(
    "Awaiting hotel confirmation",
    `<p>Hi ${esc(name)}, we received your payment for <b>${esc(b.hotelSnapshot?.hotelName)}</b>. The hotel will confirm shortly; you will be refunded in full if it cannot.</p>`,
  ),
});
export const bookingCancelledEmail = ({ name, b }) => ({
  subject: `Booking cancelled - ${b.bookingNumber}`,
  html: wrap(
    "Booking cancelled",
    `<p>Hi ${esc(name)},</p><p>Your booking ${esc(b.bookingNumber)} at ${esc(b.hotelSnapshot?.hotelName)} was cancelled.</p><p>Refund: <b>${inr(b.cancellationDetails?.refundAmount || 0)}</b> (${esc(b.cancellationDetails?.refundPercent ?? 0)}% of the refundable amount).</p>`,
  ),
});
export const vendorNewBookingEmail = ({ name, b }) => ({
  subject: `New booking ${b.bookingNumber}`,
  html: wrap(
    "New booking received",
    `<p>Hi ${esc(name)},</p><p>${esc(b.roomQuantity)} x ${esc(b.priceSnapshot?.roomName)} at ${esc(b.hotelSnapshot?.hotelName)}, ${d(b.checkIn)} to ${d(b.checkOut)}.</p>`,
  ),
});
export const decisionEmail = ({ name, subject, message }) => ({
  subject,
  html: wrap(subject, `<p>Hi ${esc(name)},</p><p>${esc(message)}</p>`),
});
