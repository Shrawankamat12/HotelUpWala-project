# HotelUpWala: Feature Mapping

Maps every existing page and feature of the static prototype to its future React page, backend API and data model.

- **Planning document only.** No frontend or backend code has been written.
- API base path: `/api/v1`. All endpoints are proposals for the next phase.
- Roles: 🌐 public · 👤 customer · 🏨 vendor · 🛡️ admin
- Source file references are to the original static project.

---

## 1. Customer website: page-by-page mapping

| # | Existing page / file | Future React route (`apps/customer-web`) | Page component | Backend API (proposed) | Models | Notes |
|---|---|---|---|---|---|---|
| 1 | `index.html` / `main.js` `P.index` | `/` | `HomePage` | `GET /public/home` (featured hotels, destinations, categories, banners, testimonials) | Hotel, City, Category, Banner, Review | Keep section order. Featured = top-rated approved hotels or admin-curated. Testimonials from real approved reviews. Hard-coded "4.8 / 12,000+" must come from aggregates |
| 2 | Home search form | (component `SearchBar`) → `/hotels?city=&checkIn=&checkOut=&rooms=&adults=&children=` | `SearchBar` | none on submit; navigates with query params | n/a | Replaces LS `search`. URL is the source of truth |
| 3 | `hotels.html` / `search.js` | `/hotels` | `HotelListPage` + `FilterSidebar`, `HotelListCard`, `SortBar` | `GET /hotels` with `city, checkIn, checkOut, rooms, adults, children, minPrice, maxPrice, stars, rating, category, propertyType, amenities, freeCancellation, coupleFriendly, sort, page, limit` | Hotel, RoomType, Inventory | Server-side filtering and pagination replaces Load More. Availability must respect dates (currently ignored). Unknown city returns an empty state (fixes defect 2) |
| 4 | City autocomplete (`datalist`) | `CityAutocomplete` | | `GET /public/cities?q=` | City | Replaces hard-coded `CITIES` |
| 5 | `hotel-details.html` / `hotels.js` | `/hotels/:slug` | `HotelDetailPage` + `Gallery`, `Lightbox`, `AmenityList`, `PolicyBox`, `VendorBox`, `RoomList`, `ReviewList`, `MapEmbed` | `GET /hotels/:idOrSlug`, `GET /hotels/:id/rooms?checkIn&checkOut&rooms&adults&children`, `GET /hotels/:id/reviews` | Hotel, RoomType, Inventory, Review, Vendor | Rooms endpoint returns availability and price per stay. Replaces templated copy, fixed amenities and "Only N left (demo)". Map placeholder becomes a real map (provider TBD). Vendor box shows business name, location and rating, never private contact |
| 6 | `room-selection.html` / `booking.js` | `/hotels/:slug/rooms` (or a step within the booking flow) | `RoomSelectionPage` + `RoomOption`, `PriceBreakdown`, `QtyStepper` | `POST /bookings/quote` `{hotelId, roomTypeId, checkIn, checkOut, rooms, adults, children, couponCode?}` | RoomType, Inventory, Coupon | Server validates capacity and availability (fixes defect 10) and returns the breakdown that is currently computed by `calc()` |
| 7 | `checkout.html` / `booking.js` | `/checkout` 👤 | `CheckoutPage` + `GuestForm`, `PaymentMethodPicker`, `CouponBox`, `PriceBreakdown` | `POST /coupons/validate`, `POST /bookings` (creates `pending_payment`, holds inventory), `POST /payments/initiate` | Booking, Payment, Coupon, Inventory | Replaces LS `draft`. Booking is only `confirmed` after payment success (or an allowed pay-at-hotel path) |
| 8 | Payment return/webhook (none today) | `/payment/result?bookingId=` | `PaymentResultPage` | `POST /payments/webhook` (gateway to server), `GET /bookings/:id` | Payment, Booking | **New**: prototype confirms instantly |
| 9 | `booking-success.html` | `/booking/success/:id` 👤 | `BookingSuccessPage` | `GET /bookings/:id` | Booking | Shows real payment status instead of "Demo Payment" |
| 10 | `my-bookings.html` | `/my-bookings` 👤 | `MyBookingsPage` + `BookingCard`, `Tabs` | `GET /bookings?status=upcoming\|completed\|cancelled&page=` | Booking | Tabs map to server-side status/date logic instead of the client-derived "done" check |
| 11 | `booking-details.html` | `/my-bookings/:id` 👤 | `BookingDetailsPage` | `GET /bookings/:id` (owner check enforced server-side) | Booking | Remove the "Internal demo reference" block |
| 12 | Cancel Booking (confirm modal) | modal on `BookingDetailsPage` and `BookingCard` | `ConfirmModal` | `POST /bookings/:id/cancel` `{reason}`, `GET /bookings/:id/cancellation-preview` | Booking, Refund, Inventory | Server applies the hotel's policy, computes refund, releases inventory (fixes defect 12) |
| 13 | Invoice download / `invoice.js` | button on success, list and details pages | `InvoiceButton` | `GET /bookings/:id/invoice` (PDF) | Booking, Vendor | Replaces browser-built HTML. Needs invoice numbering and tax lines |
| 14 | `wishlist.html` / `wishlist.js` | `/wishlist` 👤 | `WishlistPage` | `GET /wishlist`, `POST /wishlist/:hotelId`, `DELETE /wishlist/:hotelId` | Wishlist | Login required, per-user. Guest hearts prompt login (fixes defect 7) |
| 15 | `login.html` / `auth.js` | `/login` | `LoginPage` | `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout` | User | JWT access token plus refresh cookie |
| 16 | `register.html` | `/register` | Customer/vendor registration forms | `POST /auth/register`, `POST /vendor/auth/register` | User, Vendor | Registration routes to account verification; duplicate accounts remain protected by unique email/mobile indexes |
| 17 | Account verification | `/verify-account`, `/vendor/verify-account` | Customer/vendor auth pages | `POST /auth/resend-otp`, `POST /auth/verify-otp` (vendor equivalents) | User, OTPVerification | Email OTP is expiring, hashed, attempt-limited, and single-use; mobile OTP is disabled when `SMS_ENABLED=false` |
| 18 | "Forgot password?" (toast only) | `/forgot-password`, `/reset-password/:token` | `ForgotPasswordPage`, `ResetPasswordPage` | `POST /auth/forgot-password`, `POST /auth/reset-password` | User, OtpToken | **New real flow** |
| 19 | `profile.html` / `profile.js` | `/profile` 👤 | `ProfilePage` + `EditProfileForm`, `ChangePasswordForm` | `GET /users/me`, `PATCH /users/me`, `PATCH /users/me/password` | User | Keeps name/email/mobile/address. Email/mobile change triggers re-verification |
| 20 | Header avatar dropdown / logout | `Header` component | `UserMenu` | `GET /auth/me`, `POST /auth/logout` | User | Replaces LS `user` |
| 21 | `offers.html` | `/offers` | `OffersPage` + `CouponCard` | `GET /offers` (active public coupons) | Coupon | Replaces `COUPONS`. Terms and validity come from coupon data |
| 22 | Home "Special Offers" banners | part of `HomePage` | `OfferBanner` | `GET /public/home` | Banner, Coupon | Admin-managed |
| 23 | `about.html` | `/about` | `CmsPage` | `GET /cms/about` | CmsPage | Content editable by admin |
| 24 | `contact.html` form | `/contact` | `ContactPage` + `ContactForm` | `POST /contact` | ContactMessage | Currently toast-only. Stores the message, emails admin, rate-limited |
| 25 | Contact-page FAQ / `faq.html` | `/faq` and contact-page FAQ snippet | `FaqPage`, `FaqAccordion` | `GET /cms/faqs` | Faq | Fix the accordion CSS (defect 3). The `/faq` content is currently headings and paragraphs |
| 26 | `privacy-policy.html` | `/privacy-policy` | `CmsPage` | `GET /cms/privacy-policy` | CmsPage | Replace demo text with approved legal copy |
| 27 | `terms-conditions.html` | `/terms-conditions` | `CmsPage` | `GET /cms/terms-conditions` | CmsPage | same |
| 28 | `cancellation-policy.html` | `/cancellation-policy` | `CmsPage` | `GET /cms/cancellation-policy` | CmsPage | Must match the cancellation engine's actual rules |
| 29 | Newsletter signup (home) | `NewsletterForm` | | `POST /newsletter/subscribe` | NewsletterSubscriber | Currently toast-only |
| 30 | "List Your Property" modal (header and footer) | `ListPropertyModal` → links into vendor onboarding | | `POST /vendor-applications` (public) | VendorApplication | Replaces LS `vendorLeads`, which no code ever reads. Fields: owner, property, email, mobile, city, type, rooms |
| 31 | Reviews carousel (home) | `TestimonialCarousel` | | `GET /public/home` (approved reviews) | Review | "Verified stay" only for reviews tied to completed bookings |
| 32 | Review submission (not present) | `/my-bookings/:id/review` 👤 | `ReviewForm` | `POST /bookings/:id/review` | Review | **New**; only for completed stays |
| 33 | Footer "Popular Cities", category tiles | `Footer`, `CategoryGrid` | | `GET /public/cities`, `GET /public/categories` | City, Category | Fix empty categories (defect 1) |
| 34 | 404 / error pages (none) | `*` | `NotFoundPage` | n/a | n/a | **New** |

---

## 2. Shared UI building blocks

| Existing function / element | Future React equivalent |
|---|---|
| `layout()` (header + footer) | `Layout`, `Header`, `Footer`, `TopBar`, `MobileNav` |
| `hotelCard()` | `HotelCard` (grid) and `HotelListCard` |
| `toast()` | Toast provider (`useToast`) |
| `confirmBox()` | `ConfirmModal` |
| `openImg()` | `Lightbox` |
| `requireLogin()` | `ProtectedRoute` (redirects to `/login` with `state.from`) |
| `fe()` field errors | Form validation layer (same messages) |
| `inr()`, `nights()`, `addDays()` | `utils/format.js`, `utils/dates.js` |
| `bdown()` | `PriceBreakdown` (renders server-provided numbers) |
| `calc()` | **Removed from client** → `pricingService` on the server |
| `stars()` | `StarRating` |
| `copyCode()` | `CouponChip` (copy button) |
| `ls` helper | Removed. Replaced by API calls and an auth/token store |

---

## 3. LocalStorage → backend replacement

| LS key | Replaced by |
|---|---|
| `user` | JWT session; `GET /auth/me` |
| `users` | `User` collection (bcrypt) |
| `pending` | Server-side `OtpToken` and unverified-user state |
| `next` | Router redirect state |
| `search` | URL query parameters |
| `draft` | `POST /bookings/quote`, then `POST /bookings` |
| `bookings` | `Booking` collection |
| `wish` | `Wishlist` collection |
| `vendorLeads` | `VendorApplication` collection |

---

## 4. Static data → database

| Prototype data (`data.js`) | Becomes |
|---|---|
| `HOTELS` / `ALL_HOTELS` (13) | `Hotel` seed records, with hotel 13 seeded as `pending` to exercise the approval flow |
| `ROOMS` template (3 types) | Sample `RoomType` records per hotel (vendors manage their own afterwards) |
| `VENDORS` (6) | `Vendor` plus owner `User` seed records, status `approved` |
| `CITIES` (8) | `City` collection |
| `CATS` (8) | `Category` collection, with "Resorts" and "Couple Friendly" resolved (see audit defect 1) |
| `COUPONS` (3) | `Coupon` records; HOTEL10 active, the other two seeded inactive or removed |
| `REVIEWS` (6) | Seed `Review` records marked as sample content |
| Facility strings | `Amenity` collection |
| Static page copy (About, FAQ, policies) | `CmsPage` and `Faq` records |

The seed importer will clearly tag all of this as demo data so it can be removed before launch.

---

## 5. Vendor dashboard: new (no existing equivalent)

Route prefix `/vendor`, app `apps/vendor-dashboard`, API prefix `/api/v1/vendor`, role 🏨.

| Feature | React route | Backend API | Models |
|---|---|---|---|
| Vendor registration/application (extends "List Your Property") | `/register` | `POST /vendor/auth/register` | User, Vendor, VendorApplication |
| Login / logout / refresh | `/login` | `POST /vendor/auth/login`, `/refresh`, `/logout` | User |
| Application / approval status | `/onboarding` | `GET /vendor/me` | Vendor |
| Business profile and KYC | `/profile` | `GET/PATCH /vendor/profile`, `POST /vendor/profile/documents` | Vendor |
| Dashboard overview | `/` | `GET /vendor/dashboard` | Booking, Payout |
| Hotels list / create / edit / submit | `/hotels`, `/hotels/new`, `/hotels/:id` | `GET/POST /vendor/hotels`, `GET/PATCH /vendor/hotels/:id`, `POST /vendor/hotels/:id/submit` | Hotel |
| Hotel images | within hotel editor | `POST /vendor/hotels/:id/images`, `DELETE`, `PATCH` (reorder) | Hotel |
| Room types | `/hotels/:id/rooms` | `GET/POST /vendor/hotels/:id/rooms`, `PATCH/DELETE /vendor/rooms/:roomId` | RoomType |
| Inventory calendar | `/inventory` | `GET /vendor/rooms/:id/inventory?from&to`, `PUT /vendor/rooms/:id/inventory` (bulk) | Inventory |
| Rates and pricing | `/rates` | `GET/PUT /vendor/rooms/:id/rates` | RoomType, Inventory |
| Cancellation policy | within hotel editor | `PATCH /vendor/hotels/:id/policies` | Hotel |
| Bookings | `/bookings`, `/bookings/:id` | `GET /vendor/bookings`, `GET /vendor/bookings/:id`, `PATCH /vendor/bookings/:id/status` (check-in, check-out, no-show), `POST /vendor/bookings/:id/cancel` | Booking |
| Reviews and replies | `/reviews` | `GET /vendor/reviews`, `POST /vendor/reviews/:id/reply` | Review |
| Earnings and payouts | `/earnings` | `GET /vendor/earnings`, `GET /vendor/payouts`, `GET /vendor/payouts/:id/statement` | Payout, Booking |
| Promotions / coupons (if enabled) | `/promotions` | `GET/POST/PATCH /vendor/coupons` | Coupon |
| Notifications | `/notifications` | `GET /vendor/notifications`, `PATCH /vendor/notifications/read` | Notification |
| Staff accounts (later phase) | `/staff` | `GET/POST/PATCH/DELETE /vendor/staff` | User |

---

## 6. Super Admin dashboard: new (no existing equivalent)

Route prefix `/admin`, app `apps/admin-dashboard`, API prefix `/api/v1/admin`, role 🛡️.

| Feature | React route | Backend API | Models |
|---|---|---|---|
| Admin login | `/login` | `POST /admin/auth/login`, `/refresh`, `/logout` | User |
| Dashboard / KPIs | `/` | `GET /admin/dashboard` | Booking, Vendor, User, Payment |
| Vendor applications queue | `/vendor-applications` | `GET /admin/vendor-applications`, `PATCH /admin/vendor-applications/:id` (approve / reject) | VendorApplication, Vendor |
| Vendor management | `/vendors`, `/vendors/:id` | `GET /admin/vendors`, `PATCH /admin/vendors/:id` (suspend, commission) | Vendor |
| Hotel moderation | `/hotels` | `GET /admin/hotels?status=`, `PATCH /admin/hotels/:id/status` (approve / reject / unpublish), `PATCH /admin/hotels/:id/featured` | Hotel |
| Customers | `/customers` | `GET /admin/users`, `PATCH /admin/users/:id/status` (block) | User |
| Bookings oversight | `/bookings` | `GET /admin/bookings`, `GET /admin/bookings/:id`, `POST /admin/bookings/:id/cancel` | Booking |
| Payments and refunds | `/payments`, `/refunds` | `GET /admin/payments`, `GET /admin/refunds`, `POST /admin/refunds/:id/process` | Payment, Refund |
| Commission and payouts | `/payouts`, `/settings/commission` | `GET /admin/payouts`, `POST /admin/payouts/run`, `PATCH /admin/payouts/:id` | Payout, Setting |
| Global coupons | `/coupons` | `GET/POST/PATCH/DELETE /admin/coupons` | Coupon |
| Master data | `/cities`, `/categories`, `/amenities` | CRUD `/admin/cities`, `/admin/categories`, `/admin/amenities` | City, Category, Amenity |
| Banners and featured content | `/banners` | CRUD `/admin/banners` | Banner |
| CMS pages and FAQs | `/cms`, `/faqs` | CRUD `/admin/cms`, `/admin/faqs` | CmsPage, Faq |
| Support inbox | `/inquiries` | `GET /admin/contact-messages`, `PATCH /admin/contact-messages/:id`, `GET /admin/newsletter` | ContactMessage, NewsletterSubscriber |
| Review moderation | `/reviews` | `GET /admin/reviews`, `PATCH /admin/reviews/:id` | Review |
| Reports and export | `/reports` | `GET /admin/reports/:type?from&to&format=csv` | multiple |
| Platform settings | `/settings` | `GET/PATCH /admin/settings` (fees, tax config, contact info) | Setting |
| Roles and admin users | `/admins` | CRUD `/admin/admins` | User |
| Audit log | `/audit-log` | `GET /admin/audit-logs` | AuditLog |

---

## 7. Cross-cutting API conventions (proposed)

- Base: `/api/v1`. JSON only. Auth via `Authorization: Bearer <accessToken>`; refresh via httpOnly cookie.
- Success shape: `{ success: true, data, meta? }`. Error shape: `{ success: false, error: { code, message, details? } }`.
- Pagination: `?page=&limit=` with `meta: { page, limit, total, totalPages }`.
- Validation on every write endpoint; rate limits on auth, OTP, contact and booking endpoints.
- Ownership enforced server-side: customers see only their bookings, vendors only their hotels' data, admins everything.

---

## 8. Page-to-defect cross-reference (from the audit)

| Audit defect | Resolved in |
|---|---|
| 1. Empty categories | Row 33, master-data seed |
| 2. Unknown city shows everything | Rows 3 and 4 |
| 3. FAQ accordion forced open | Row 25 |
| 5. Hotel lookup crash | Rows 9, 10, 11 (server-side lookup, no client hotel array) |
| 7. Browser-global wishlist | Row 14 |
| 8, 9. Pre-verification account and duplicate identities | Rows 16, 17 |
| 10. No capacity/availability check | Row 6 |
| 12. Cancellation ignores policy | Row 12 |
