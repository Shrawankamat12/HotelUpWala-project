# HotelUpWala Frontend API Mapping

The React client uses `/api/v1` and the existing backend route contracts.

| Frontend area | Primary API services |
|---|---|
| Public home/search/content | `publicService`, `/public/*`, `/hotels` |
| Customer authentication | `authService`, `/auth/*`, `/vendor/auth/*`, `/admin/auth/*` |
| Customer profile and wishlist | `customerService`, `/customer/*` |
| Quotes, bookings, payments | `bookingService`, `/bookings/*`, `/coupons/*`, `/payments/*` |
| Notifications and support | `engagementService`, `/notifications/*`, `/support/*` |
| Vendor profile/KYC/properties/inventory | `vendorService`, `/vendor/profile`, `/vendor/kyc`, `/vendor/hotels`, `/vendor/rooms` |
| Vendor bookings/finance/reviews | `vendorService`, `/vendor/bookings`, `/vendor/finance`, `/vendor/reviews` |
| Admin operations | `adminService`, `/admin/*` |

## Session conventions

- Access tokens are held in memory per audience.
- Refresh cookies remain HttpOnly and audience-scoped.
- The Axios interceptor queues refresh attempts and prevents refresh loops.
- Role routes require the matching audience session.
- Socket.IO connects using the active audience access token.

## Booking safety

Booking creation sends an `Idempotency-Key`. Quotes and price breakdowns come from the backend. Frontend payment success is never presented until backend payment verification confirms the booking.
