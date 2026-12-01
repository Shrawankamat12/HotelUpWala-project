# HotelUpWala: Existing Project Audit

**Scope:** `HotelUpWala (2).zip` (static prototype, 32 files, about 88 KB)
**Method:** Every file was opened and read in full. The seed data in `js/data.js` was also evaluated in Node to verify counts and cross-references instead of trusting the code by eye.
**Status of original project:** Untouched. The audit was done on a scratch extraction. Nothing in the ZIP was modified or deleted.

---

## 0. Executive summary

- The project is a **client-side-only demo**. There is no server, no database, no network call to any backend, and no real authentication. Everything "dynamic" is JavaScript reading from `data.js` or `localStorage`.
- All 20 HTML files are **identical empty shells** (`<div id="app"></div>` plus a `data-page` attribute). Each page is rendered by a template-string function registered as `P['page-name']` in the JS files.
- The **UI is coherent and worth preserving**: navy/orange design system, Poppins plus Playfair Display, Font Awesome icons, pill buttons, hover-lift cards, a sticky blurred header, and a footer with a "List Your Property" CTA band.
- A thin "multi-vendor" layer already exists in the seed data (6 vendors, hotels with `vendorId`, `pending`/`approved` status, "Managed by" labels). **It is read-only display data.** No vendor or admin can do anything.
- 14 concrete defects were found (section 8.5). Several are visible to a customer today, for example two of the eight category tiles on the home page lead to empty result pages.

---

## 1. Complete existing folder structure

The ZIP contains a doubled root folder (`HotelUpWala/HotelUpWala/`). The real project root is the inner folder.

```
HotelUpWala/
└── HotelUpWala/
    ├── index.html                  (home)
    ├── hotels.html                 (search results / listing)
    ├── hotel-details.html
    ├── room-selection.html
    ├── checkout.html
    ├── booking-success.html
    ├── booking-details.html
    ├── my-bookings.html
    ├── wishlist.html
    ├── profile.html
    ├── login.html
    ├── register.html
    ├── otp-verification.html
    ├── offers.html
    ├── about.html
    ├── contact.html
    ├── faq.html
    ├── privacy-policy.html
    ├── terms-conditions.html
    ├── cancellation-policy.html
    ├── css/
    │   ├── style.css               (7.1 KB, tokens, base, header/footer, components)
    │   ├── pages.css               (5.6 KB, page-specific layouts, reviews carousel)
    │   └── responsive.css          (1.3 KB, breakpoints 600 / 992 / 1100 px)
    ├── js/
    │   ├── data.js                 (5.3 KB, ALL seed data: hotels, rooms, vendors, coupons, reviews)
    │   ├── main.js                 (19.4 KB, helpers, layout shell, home + static pages, list-property modal)
    │   ├── hotels.js               (3.5 KB, hotel-details page)
    │   ├── search.js               (6.2 KB, hotels listing, filters, sort, load-more)
    │   ├── wishlist.js             (0.7 KB, wishlist toggle + page)
    │   ├── booking.js              (11.1 KB, pricing calc, room selection, checkout, success, my-bookings, booking-details)
    │   ├── auth.js                 (4.3 KB, login, register, OTP)
    │   ├── profile.js              (2.1 KB, profile edit, change password)
    │   └── invoice.js              (1.6 KB, client-side HTML invoice download)
    └── images/                     (EMPTY, no local images exist)
```

**Observations**
- `images/` is empty. Every image (hotel galleries, room photos, destination tiles, hero banner) is a random placeholder from `https://picsum.photos/seed/...`. The hero banner URL is hard-coded in `pages.css`; all others are generated in `data.js`/`main.js`.
- `index.html` is formatted for reading. The other 19 HTML files are minified one-liners. They contain no content differences apart from `<title>` and `data-page`.
- Every page loads **all 9 JS files** in the same global scope in a fixed order (`data → main → hotels → search → wishlist → booking → auth → profile → invoice`), then calls `initPage()` on load.
- External dependencies, all via CDN: Google Fonts (Poppins 400/500/600/700, Playfair Display 600/700), Font Awesome 6.5.1 (cdnjs), picsum.photos.

---

## 2. All existing pages

| # | File | `data-page` key | Handler location | Login needed | Data source |
|---|---|---|---|---|---|
| 1 | `index.html` | `index` | `main.js` `P.index` | No | `HOTELS`, `CITIES`, `CATS`, `REVIEWS` |
| 2 | `hotels.html` | `hotels` | `search.js` `P.hotels` | No | `HOTELS` (approved only) |
| 3 | `hotel-details.html` | `hotel-details` | `hotels.js` `P['hotel-details']` | No | `HOTELS` |
| 4 | `room-selection.html` | `room-selection` | `booking.js` | No (login checked on Continue) | `HOTELS`, LS `search` |
| 5 | `checkout.html` | `checkout` | `booking.js` | **Yes** | LS `draft`, `user` |
| 6 | `booking-success.html` | `booking-success` | `booking.js` | **Yes** | LS `bookings` |
| 7 | `my-bookings.html` | `my-bookings` | `booking.js` | **Yes** | LS `bookings` |
| 8 | `booking-details.html` | `booking-details` | `booking.js` | **Yes** (owner check) | LS `bookings` |
| 9 | `wishlist.html` | `wishlist` | `wishlist.js` | No (**no guard**) | LS `wish` |
| 10 | `profile.html` | `profile` | `profile.js` | **Yes** | LS `user`, `users` |
| 11 | `login.html` | `login` | `auth.js` | No | LS `users` |
| 12 | `register.html` | `register` | `auth.js` | No | LS `users` |
| 13 | `otp-verification.html` | `otp-verification` | `auth.js` | Needs LS `pending` | hard-coded OTP |
| 14 | `offers.html` | `offers` | `main.js` | No | `COUPONS` |
| 15 | `about.html` | `about` | `main.js` | No | static copy |
| 16 | `contact.html` | `contact` | `main.js` | No | static copy; form goes nowhere |
| 17 | `faq.html` | `faq` | `main.js` | No | static copy (7 items) |
| 18 | `privacy-policy.html` | `privacy-policy` | `main.js` | No | static "demo" copy |
| 19 | `terms-conditions.html` | `terms-conditions` | `main.js` | No | static "demo" copy |
| 20 | `cancellation-policy.html` | `cancellation-policy` | `main.js` | No | static "demo" copy |

**Non-page UI:** the "List Your Property" modal (`listProperty()` in `main.js`), the confirm modal (`confirmBox`), toast notifications, and the image lightbox (`openImg`) are overlays, not pages.

---

## 3. Existing customer features

Legend: **Works (client-only)** means it functions in the browser but is not backed by a server. **Display only** means it renders but does nothing real.

| Feature | Actual implementation | Verdict |
|---|---|---|
| Destination search (home + listing) | Form saves `{city, ci, co, rooms, adults, children}` to LS `search`, then navigates to `hotels.html?city=`. Validates check-out > check-in. | Works (client-only); dates and guests are **never used** for availability |
| Listing filters | Client-side filter of the `HOTELS` array: max price (₹1,000–₹20,000 slider), city, stars, guest rating, category, property type, 4 amenity checkboxes, free cancellation, couple friendly | Works (client-only) |
| Sorting | Recommended (seed order), price low/high, top rated, most reviewed | Works; "Recommended" is just array order |
| Pagination | "Load More" reveals 6 more cards | Works (client-only) |
| Hotel details | Renders from seed object: 5-image gallery with lightbox, description, highlights, amenities, policies, vendor box, rooms, 4 reviews | Works; a lot is templated (see section 6) |
| Map | A striped `div` that says "Map placeholder" | **Fake** |
| Room selection | Radio list of the hotel's 3 generated room types, room quantity (1–5), live price breakdown | Works (client-only); no capacity or availability validation |
| Checkout | Guest details form, 5 payment-method radios, coupon box | Works (client-only); **no payment** |
| Coupon | Only the literal string `HOTEL10` (10% off) is accepted | **Fake** (hard-coded) |
| Booking creation | Builds a booking object in the browser and prepends to LS `bookings`. ID `HUW` + last 8 digits of `Date.now()` | **Fake** persistence |
| Booking success page | Reads the booking from LS | Works (client-only) |
| My bookings | Tabs: Upcoming / Completed / Cancelled. "Completed" is **derived** (check-out date before today), not a stored status | Works (client-only) |
| Booking details | Full breakdown, customer info, hotel policies, invoice button | Works (client-only) |
| Cancellation | Confirm modal, then sets `status:'cancelled'` in LS | **Fake**; no policy check, no refund, no reason |
| Invoice | Builds an HTML string and downloads it as `Invoice-<id>.html`. Labelled "DEMO" | **Fake** (not a tax invoice, not PDF) |
| Wishlist | Array of hotel IDs in LS `wish` | Works (client-only); **per browser, not per user** |
| Registration | Validates name/email/mobile/password/terms, writes a **plain-text-password** user into LS `users` | **Fake** |
| Login | Matches email-or-mobile plus plain password against LS `users`, then forces OTP | **Fake** |
| OTP verification | Compares typed digits to the constant `123456`. 6-box input, resend timer (30 s) | **Fake** |
| Session | `user` object stored in LS. No token, no expiry | **Fake** |
| Forgot password | Toast: "password reset link sent (not really)" | **Fake** |
| Remember me | Checkbox bound to nothing | **Fake** |
| Profile | Edit name/email/mobile/address, change password (all against LS) | Works (client-only) |
| Offers page | Lists 3 coupons; copy-to-clipboard; 2 are labelled "demo - not applicable" | Display only |
| Contact form | Pattern-validates, then toasts "received (demo)". **Nothing is stored or sent** | **Fake** |
| Newsletter | Toast "Subscribed successfully!" | **Fake** |
| FAQ / policies | Static text; policies carry a "must be finalized by legal counsel" banner | Static |
| List Your Property | Modal form saves to LS `vendorLeads`. Says "Demo only... vendor dashboard comes in the next phase" | **Fake** |
| Reviews (home carousel + per-hotel) | Rotated slices of a 6-item pool. **No submission flow** | Display only |

---

## 4. Existing UI and design details (to be preserved)

### 4.1 Design tokens (`style.css` `:root`)

| Token | Value | Use |
|---|---|---|
| `--navy` | `#102A43` | Headings, header text, dark buttons, footer base (`#0b2033` in footer) |
| `--or` | `#FF8A34` | Primary buttons, accents, active nav, prices' discount label |
| `--grey` | `#F4F6F9` | Alternate section background, hover background |
| `--tx` | `#334E68` | Body text |
| `--r` | `16px` | Card radius |
| Other colours | `#e6f6ec` / `#1b7a3d` (success tag), `#fff3e6` / `#c2570a` (free-cancellation tag), `#e8f0fe` / `#1a56b0` (breakfast tag), `#d64545` (danger button), `#e63946` (heart), `#f5a623` (stars) | Status and tag colours |

### 4.2 Typography and icons
- Body: **Poppins** (400/500/600/700). Headings (h1–h3): **Playfair Display** (600/700).
- Icons: **Font Awesome 6.5.1** (solid, regular and brands).
- Hero h1 46 px (30 px on mobile); section titles 30 px.

### 4.3 Layout and component inventory

| Component | Notes |
|---|---|
| **Top bar** | Navy strip: support phone and tagline. Hidden at 1100 px and below |
| **Sticky header** | 72 px, translucent white with backdrop blur; gradient logo mark (orange) plus "Hotel**UpWala**" wordmark with "Discover Stays" sub-line; pill nav links (active = pale orange); "List Your Property" navy button; Login/Register or avatar dropdown (Profile, My Bookings, Wishlist, Logout; orange top border) |
| **Footer** | Orange CTA band ("Own a hotel? List it on HotelUpWala"), 5-column link grid (brand + socials, Explore, Popular Cities, Support, Get in touch), bottom bar with payment-brand icons and "Back to top" |
| **Hero + search box** | Dark-navy overlay on a banner; white 7-column search card (Destination, Check-in, Check-out, Rooms, Adults, Children, Search) |
| **Destination tiles** | 170 px image tiles with zoom-on-hover and white label |
| **Category cards** | Centered icon in orange plus label |
| **Hotel card** (grid) | Image with heart button, stars, name, location, rating badge, reviews, struck-through price, price, discount %, "per night + taxes", up to 3 amenity tags, optional "Free cancellation", "Managed by" vendor |
| **Hotel list card** | 3-column: image, details with tags, price/CTA column |
| **Filters sidebar** | Sticky card |
| **Gallery** | Grid, one large and four small images, lightbox on click |
| **Room card** | Image, details, price and "Select Room" |
| **Offer card** | Navy gradient with dashed coupon "chip" |
| **Review carousel** | Scroll-snap cards with prev/next |
| **Auth card** | Centered 440 px; OTP six-box input |
| **Tabs, status pills** | Pills with green/red states |
| **Toasts, confirm modal, lightbox** | Slide-in toasts with a green/red left border |
| **Hover behaviour** | Cards lift 5 px with deeper shadow; buttons lift 2 px with an orange glow |
| **Breakpoints** | 600 / 992 / 1100 px. Grids collapse 4→2→1; nav becomes a burger menu at 1100 px |

### 4.4 Home page section order (to be reproduced)
Hero + search → Popular Destinations (8 cities) → Featured Hotels (top 6 by rating) → Browse by Category (8) → Special Offers (2 banners) → Why Choose Us (4) → Testimonials carousel → How It Works (5 steps) → Newsletter signup.

---

## 5. Existing JavaScript functionality (file by file)

| File | Size | Responsibilities |
|---|---|---|
| `data.js` | 5.3 KB | Constants `CITIES`, `CATS`, `ROOMS` template, `COUPONS`, `REVIEWS`, `VENDORS`. Generator `mk()` builds hotels. Post-processing derives `disp` (discounted price), `free` (see 8.5), `ptype`, `cin`/`cout`, `rv`, room `uid` and `avail`, then filters to approved hotels. Exposes `HOTELS` (12 visible) and `ALL_HOTELS` (13) |
| `main.js` | 19.4 KB | Helpers (`$`, `$$`, `ls` LocalStorage wrapper, `qs`, `inr`, `nights`, `toast`, `confirmBox`, `requireLogin`), the `layout()` shell (header and footer), `hotelCard()`, home page, offers, about, contact, FAQ and policy pages, the "List Your Property" modal |
| `search.js` | 6.2 KB | Listing page: search form, filter sidebar, sort, load-more, wishlist hearts |
| `hotels.js` | 3.5 KB | Hotel detail page and image lightbox |
| `wishlist.js` | 0.7 KB | `toggleWish()` and the wishlist page |
| `booking.js` | 11.1 KB | `calc()` price engine, `bdown()` price breakdown, room selection, checkout, success, my-bookings (tabs, cancel), booking details |
| `auth.js` | 4.3 KB | Login, register (with field-level validation `fe()`), OTP |
| `profile.js` | 2.1 KB | Profile edit and password change |
| `invoice.js` | 1.6 KB | HTML invoice generation and download |

### 5.1 Pricing logic as implemented (`calc()` in `booking.js`)
```
base    = room.disp × rooms × nights            // discounted price × qty × nights
disc    = (room.price − room.disp) × rooms × nights   // shown as "Discount"
coupon  = HOTEL10 ? round(base × 10%) : 0
tax     = round((base − coupon) × 12%)          // flat 12%, label "Taxes (12%)"
fee     = 99                                    // flat platform fee
total   = base − coupon + tax + fee
```
Room price per hotel is `round(hotel.price × multiplier / 100) × 100` with multipliers 1.0 / 1.3 / 1.8 for Standard / Deluxe / Executive Suite.

---

## 6. Existing demo / static data

### 6.1 Hotels (13 generated records; hotel 13 is `pending` and hidden from customers)

| ID | Hotel | City | Category | Stars | Rating | Reviews | Base ₹/night | Disc % | Shown ₹ | Vendor | Status | Free cancel | Couple |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | The Imperial Heritage | Delhi | Luxury | 5 | 9.2 | 2410 | 14500 | 20 | 11600 | VEND001 | approved | Yes | Yes |
| 2 | Aerocity Business Inn | Delhi | Business | 4 | 8.6 | 1320 | 6200 | 15 | 5270 | VEND001 | approved | Yes | No |
| 3 | Sunset Bay Resort | Goa | Beach Resorts | 5 | 9.0 | 1890 | 11800 | 25 | 8850 | VEND002 | approved | No | Yes |
| 4 | Palm Grove Budget Stay | Goa | Budget | 3 | 8.1 | 960 | 2400 | 10 | 2160 | VEND002 | approved | Yes | No |
| 5 | Marine Drive Grand | Mumbai | Luxury | 5 | 9.1 | 3120 | 16900 | 18 | 13858 | VEND003 | approved | Yes | Yes |
| 6 | Bandra Urban Suites | Mumbai | Business | 4 | 8.4 | 1105 | 7400 | 12 | 6512 | VEND003 | approved | No | No |
| 7 | Rambagh Palace Haveli | Jaipur | Luxury | 5 | 9.4 | 2760 | 18500 | 22 | 14430 | VEND004 | approved | Yes | Yes |
| 8 | Pink City Family Resort | Jaipur | Family | 4 | 8.5 | 1450 | 5600 | 20 | 4480 | VEND004 | approved | Yes | No |
| 9 | Himalayan Snow Lodge | Manali | Boutique | 4 | 8.8 | 1230 | 5200 | 15 | 4420 | VEND005 | approved | No | Yes |
| 10 | Mall Road Mountain Retreat | Shimla | Family | 3 | 8.2 | 870 | 3600 | 10 | 3240 | VEND005 | approved | Yes | No |
| 11 | Taj View Heritage | Agra | Luxury | 5 | 9.0 | 2050 | 12900 | 20 | 10320 | VEND006 | approved | Yes | Yes |
| 12 | Indiranagar Tech Hotel | Bengaluru | Business | 4 | 8.7 | 1680 | 6800 | 14 | 5848 | VEND006 | approved | No | No |
| 13 | Garden City Budget Inn | Bengaluru | Budget | 3 | 7.9 | 740 | 2200 | 8 | 2024 | VEND001 | **pending** | Yes | No |

Amenities per hotel (before the fixed extras): Wi-Fi (13), Breakfast (12), Pool (7), Restaurant (8, auto-added to Luxury/Business/Resort categories), Spa (4), Gym (3), Beach (1), Kids Club (1), Bonfire (1).

### 6.2 Vendors (6 records, all `approved`)

| ID | Name | Location | Rating | Hotels |
|---|---|---|---|---|
| VEND001 | Heritage Hospitality Pvt Ltd | Delhi | 9.1 | 1, 2, 13 |
| VEND002 | Coastal Stays Group | Goa | 8.9 | 3, 4 |
| VEND003 | Metro Urban Hotels | Mumbai | 8.7 | 5, 6 |
| VEND004 | Royal Rajputana Resorts | Jaipur | 9.3 | 7, 8 |
| VEND005 | Himalayan Retreats Co. | Manali | 8.6 | 9, 10 |
| VEND006 | Sunrise Hospitality LLP | Bengaluru | 8.8 | 11, 12 |

### 6.3 Other static data

| Data | Content |
|---|---|
| Cities (8) | Delhi, Goa, Mumbai, Jaipur, Manali, Shimla, Agra, Bengaluru |
| Categories (8) | Luxury, Budget, Resorts, Business, Family, Couple Friendly, Boutique, Beach Resorts (icons assigned) |
| Room template (3) | Standard Room (1 Queen, 2 guests, 260 sq ft, no breakfast), Deluxe Room (1 King, 3 guests, 340 sq ft, breakfast), Executive Suite (King + Sofa Bed, 4 guests, 520 sq ft, breakfast). Room `avail` is a formula, not real stock |
| Coupons (3) | HOTEL10 (works), WELCOME15 and WEEKEND20 (display only), all "Valid till 31 Dec 2026" |
| Reviews (6) | Aarav Sharma, Priya Nair, Rohit Verma, Neha Kapoor, Karan Mehta, Sneha Iyer |
| Hotel-level fixed text | Check-in 2:00 PM, check-out 11:00 AM, 4 highlights, "Valid government ID... Pets not allowed", cancellation sentence, auto-generated description, 4 extra amenities (Room Service, Parking, Air Conditioning, Laundry) shown for every hotel |
| Site content | Support phone `+91 98765 43210`, `support@hotelupwala.demo`, "Demo Office, New Delhi", hero/tagline copy, 5 social links (demo toasts), About (mission/vision/benefits), 7 FAQ items, 3 policy pages |
| Home page stats | "4.8" rating and "12,000+ verified reviews" are typed in. They do not derive from data |
| Demo OTP | `123456`, printed on the OTP page |
| Images | 100% `picsum.photos` random seeds. No real property imagery exists |

---

## 7. All LocalStorage dependencies

| Key | Written by | Read by | Contents | Risk | Replacement |
|---|---|---|---|---|---|
| `user` | OTP verify, profile save | `user()` in nearly every page; header avatar | Logged-in customer (without password) | No token or expiry; trivially forgeable | JWT access token and httpOnly refresh cookie; `GET /auth/me` |
| `users` | register, profile, password change | login, register, profile | **All accounts including plain-text passwords** | Critical security flaw | `User` collection with bcrypt hashes |
| `pending` | register, login | OTP page | User awaiting OTP | OTP is client-side only | Server-side OTP records with expiry and attempt limits |
| `next` | `requireLogin`, room selection | OTP page (redirect after login) | Post-login redirect target | Low | React Router `state.from` or `?redirect=` |
| `search` | home and listing search forms | `getSearch()` (listing, room selection) | `{city, ci, co, rooms, adults, children}` | Low (UX state) | URL query params plus a lightweight client store |
| `draft` | room selection, coupon apply | checkout | In-progress booking selection | Price manipulable | Server-side `POST /bookings/quote` then `POST /bookings` |
| `bookings` | checkout, cancel | my-bookings, details, success, invoice | **All bookings for all users in the browser**, with client-computed totals | Critical: totals and status editable by the user | `Booking` collection; server computes totals |
| `wish` | `toggleWish` | cards, wishlist page, profile | Array of hotel IDs | Shared by every user on the browser; not cleared on logout | `Wishlist` collection keyed by user |
| `vendorLeads` | "List Your Property" modal | **never read anywhere** | Vendor applications | Data goes into a dead end | `VendorApplication` collection and an admin review queue |

All reads and writes go through the `ls` helper in `main.js`, except 4 direct `localStorage.removeItem` calls (`user`, `draft`, `pending`, `next`) and one in `main.js` that reads the `user` key.

---

## 8. Fake / demo functionality

### 8.1 Explicitly labelled demo
Demo banner and footer ("Demo website - no real bookings or payments"); "Demo OTP: 123456"; "Demo Payment (...)" on bookings and invoices; "Only N left (demo)"; "Demo - no refund will be processed"; policy pages flagged "must be finalized by legal counsel"; `support@hotelupwala.demo`; social links toast "Demo link".

### 8.2 Not labelled, but fake

| Item | Why it is fake |
|---|---|
| Login and sessions | Plain-text passwords compared in the browser; session is an LS object |
| OTP | Constant `123456`, checked client-side. Required on **every** login, not just first verification |
| Payment methods | Five radios, none connected; booking is "confirmed" immediately |
| Availability | `avail` is `2 + (h.id + round(r.m×3)) % 6`. Bookings never decrement it; two people can book the same room endlessly |
| Hotel ratings and review counts | Typed into seed data. Per-hotel reviews are a rotating slice of 6 shared reviews. "Verified stay" badge is a constant label |
| Free vs non-refundable | `h.free = (id % 3 !== 0)`. Hotels 3, 6, 9 and 12 are non-refundable only because of their ID arithmetic |
| Vendor and customer IDs | `CUST###` from `users.length + 1`; `VEND00n`/`ROOM###n` from array index; booking ID from the clock |
| Maps | Placeholder box |
| Contact form, newsletter, forgot-password | Toast only |
| Invoice | Browser-built HTML, marked demo; no invoice number, GSTIN or tax breakup beyond a flat label |
| Search dates and guest counts | Collected, shown in the summary line, never used to filter anything |
| "Thousands of stays" / "12,000+ reviews" | Marketing copy; the data holds 12 visible hotels |

### 8.3 Pricing and tax
The flat 12% tax and flat ₹99 platform fee are placeholders. Indian hotel-accommodation GST depends on the per-night tariff, and marketplace obligations (commission, collection at source, invoicing) apply once a platform collects money. **The 12% flat rate should not be carried into the real product**; the actual rules and rates need confirming with a tax professional before launch.

### 8.4 Security issues in the current implementation
- Passwords stored in plain text in `localStorage`.
- Prices, totals and booking status are computed and stored client-side, so they are user-editable.
- User-supplied strings (name, guest names, special requests, address) are interpolated into `innerHTML` templates without escaping. In a real system this is a stored-XSS risk. React escapes by default, but the backend must still validate and sanitise.
- No rate limiting, lockout or OTP expiry anywhere.

### 8.5 Defects found (behaviour that is wrong even as a demo)

| # | Defect | Evidence | Impact |
|---|---|---|---|
| 1 | **"Resorts" and "Couple Friendly" categories return zero hotels.** Hotels 3 and 9 were the only "Resorts"; they were reassigned to "Beach Resorts"/"Boutique" in `data.js`. No hotel has category "Couple Friendly" (it only exists as a boolean flag) | Verified by evaluating the seed data | 2 of 8 home-page category tiles lead to "No hotels found" |
| 2 | **Unknown or differently-cased destination silently shows all hotels.** The listing city `<select>` has no matching option, falls back to "All cities", and the heading reads "Hotels across India" | `search.js` `opt()` uses strict `==` against `CITIES` | Typing "goa" or "Chandigarh" returns everything |
| 3 | **FAQ accordion never collapses.** `.faq p{display:block}` in `pages.css` overrides the hidden state | `pages.css` last rule block | Contact-page FAQ toggle has no visible effect |
| 4 | **CSS typo** `max-height90vh` in `.modal.wide` | `pages.css` | Harmless (a correct `max-height:90vh` follows), but shows copy-paste drift |
| 5 | **Crash risk if a hotel is un-approved after booking.** `my-bookings` and `booking-success` look the hotel up in the approved-only `HOTELS` array and read `h.images[0]`. `booking-details` has an `ALL_HOTELS` fallback; the other two do not | `booking.js` | A booking for a later-hidden hotel breaks the page |
| 6 | **Vendor/city inconsistencies.** Hotel 11 (Agra) is assigned to the Bengaluru vendor; hotel 13 (Bengaluru) to the Delhi vendor | Verified | Wrong "Managed by" details |
| 7 | **Wishlist is browser-global.** No login needed; survives logout; shared by all accounts | `wishlist.js`, `main.js` logout | Wrong data model |
| 8 | **Account created before OTP verification.** `register` writes the user to `users` first and then asks for OTP | `auth.js` | Unverified accounts can log in later |
| 9 | **Email uniqueness is case-sensitive at registration but case-insensitive at login**; mobile uniqueness is never checked; profile email change does not check uniqueness | `auth.js`, `profile.js` | Duplicate identities |
| 10 | **No capacity or availability validation.** Adults + children are never compared against `room.guests × qty`. Rooms up to 5 regardless of stock | `booking.js` | Impossible bookings |
| 11 | **Past dates allowed on the listing search form.** `min` is set only on the home page form | `search.js` | Past check-in accepted |
| 12 | **Cancellation ignores policy.** Non-refundable hotels can be cancelled; the 24-hour free window is never checked; no refund state or reason | `booking.js` | Policy shown ≠ policy enforced |
| 13 | **Hotel "Save" button gives no visual state.** It toggles class `on`, which has no style on `.btn.line` | `hotels.js` | Only a toast confirms |
| 14 | **"Remember me" does nothing**; "Recommended" sort is just seed order | `auth.js`, `search.js` | Misleading controls |

---

## 9. Missing backend functionality

Nothing exists server-side. Everything below must be built.

- Express server, MongoDB connection, environment config, error handling, logging
- Real user accounts (bcrypt hashes), JWT access and refresh tokens, role-based access (customer / vendor / admin)
- OTP generation, storage, expiry, attempt limits and SMS/email delivery
- Forgot and reset password with a one-time token
- Hotel, room-type and amenity CRUD; city, category and property-type master data
- Image upload and storage (the project has no images at all)
- **Date-aware inventory and availability**, with atomic reservation to prevent double-booking
- Server-side price quote (rates, discounts, taxes, fees, coupon) so the client cannot set prices
- Search API: filter, sort, paginate, text/geo search, indexes
- Booking lifecycle (pending payment, confirmed, checked-in, completed, cancelled, no-show, expired), with idempotent creation
- Payment gateway integration, webhooks, refunds
- Cancellation policy engine and refund calculation
- Coupon engine (types, limits, validity, per-user usage, vendor- or platform-funded)
- Review submission tied to completed stays, plus moderation
- Wishlist per user
- Invoice generation (PDF) with proper numbering
- Email/SMS notifications (booking confirmation, cancellation, OTP, vendor alerts)
- Contact messages, newsletter subscribers, vendor applications
- CMS for FAQ, About, policies, banners
- Security middleware: Helmet, CORS, rate limiting, input validation, NoSQL-injection sanitising
- Seed script that **imports the existing demo data** (as reference/sample content, clearly marked)

---

## 10. Missing vendor dashboard functionality

The only vendor-side artefacts today are the read-only `VENDORS` array, the "Managed by" labels, and the unused `vendorLeads` form. A real vendor dashboard needs:

- Vendor application, onboarding and approval status; vendor login
- Business profile and KYC (legal name, GSTIN/PAN, bank details, documents)
- Property management: create/edit hotels, submit for approval, see approval status and rejection reasons
- Room-type management: beds, occupancy, size, amenities, photos
- Image upload and gallery ordering
- Inventory calendar: per-date room counts, stop-sell, minimum stay
- Rates: base price, seasonal and weekend pricing, discounts, extra-guest rules
- Cancellation policy per hotel or rate plan
- Booking inbox: list, filters, guest details, status changes (check-in, check-out, no-show), vendor-initiated cancellation
- Reviews: view and reply
- Earnings: gross, commission, net, payout history, statements
- Vendor-level coupons or promotions (if allowed)
- Notifications; staff sub-accounts with limited roles (later phase)
- Dashboard overview: occupancy, upcoming arrivals, revenue, ratings

---

## 11. Missing admin dashboard functionality

The only admin-like concept in the prototype is the `pending`/`approved` field that hides hotel 13. No tooling exists. A Super Admin dashboard needs:

- Admin login (separate from customer/vendor auth), role and permission management
- Platform overview: GMV, bookings, commission earned, new vendors/users, conversion
- Vendor management: applications queue, approve / reject / suspend, view KYC documents
- Hotel moderation: approve / reject / unpublish listings and edits
- Customer management: list, search, block/unblock
- Booking oversight: all bookings, force-cancel, dispute handling
- Payments, refunds and payout settlement; commission rules (global and per vendor)
- Global coupons and promotional banners; featured hotels and destinations
- Master data: cities, categories, property types, amenities
- CMS: About, FAQ, Privacy, Terms, Cancellation policy
- Support inbox: contact messages, newsletter subscribers
- Review moderation
- Reports and CSV exports; audit log of admin actions; platform settings (fees, tax config, contact info)

---

## 12. Features that should be preserved

Preserve as design and behaviour references. Re-implement them in React with the same look.

1. **The entire visual identity**: tokens, typography, logo mark and wordmark, pill buttons, card hover-lift, toast style, modal style (section 4).
2. **Page inventory and navigation**: the 20 pages, header links, avatar dropdown, footer columns, the "List Your Property" CTA in both header and footer.
3. **Home page section order and copy** (section 4.4).
4. **Search flow**: destination + dates + rooms + guests, then results with the sticky filter sidebar (same filter set and sort options), Load More, wishlist hearts.
5. **Hotel detail layout**: gallery with lightbox, highlights, amenities, policies box, **"Property Managed By" vendor box**, room list with Select Room, reviews grid.
6. **Booking flow shape**: Room selection (with quantity stepper and live breakdown), Checkout (guest details, payment methods, coupon), Success, My Bookings tabs (Upcoming / Completed / Cancelled), Booking details, Invoice download.
7. **Price breakdown presentation** (room price, discount, coupon, taxes, platform fee, payable). The *structure* stays; the *numbers* move server-side.
8. **Registration and login UX**: field-level validation messages, 6-box OTP input with resend countdown, post-login redirect to the originally requested page.
9. **Customer privacy rule** in the existing copy: private owner contact details are never shown to guests.
10. **Coupon UX**: copy-code chip on the offers page, apply box in checkout.
11. **Validation rules worth keeping**: 10-digit Indian mobile starting 6–9, email regex, password at least 6 characters (recommend raising this), check-out after check-in.
12. **Responsive behaviour** (burger menu at 1100 px, grid collapse at 992/600 px).
13. **Seed data as sample content**: the 13 hotels, 6 vendors, cities and categories become the database seed and design reference.

---

## 13. Features that should be improved

| Area | Improvement |
|---|---|
| Authentication | Real JWT with refresh; bcrypt; OTP only where it adds value (registration, password reset, optionally sensitive actions) instead of every login; lockout and rate limiting |
| Search | Make dates and guests meaningful (availability); validate destination; fuzzy/autocomplete city; sync filters to the URL; server-side pagination in place of Load More |
| Categories | Fix the empty categories (defect 1): decide whether "Couple Friendly" is a category or a filter and keep a single source of truth |
| Hotel detail | Real map, real photos, per-hotel policies instead of identical text, real rooms and amenities |
| Availability | Per-date inventory with atomic decrement and expiry on unpaid holds |
| Pricing | Server-authoritative quote; real tax configuration; transparent commission handled outside the guest price |
| Payments | Real gateway with webhook-confirmed bookings; "Pay at Hotel" as a controlled option |
| Cancellation | Enforce each hotel's policy; compute the refund; record reason and refund status |
| Invoice | Numbered PDF with vendor details and proper tax lines |
| Reviews | Only for completed stays, one per booking, moderation |
| Wishlist | Per-user, requires login, syncs across devices |
| Forms | Real contact/newsletter/vendor-application persistence with admin follow-up |
| Content | Replace "demo" legal pages with counsel-approved text served via CMS |
| Accessibility and SEO | Fix hover-only dropdown on touch, add proper labels/aria, page titles and meta descriptions per route, consider pre-rendering for public pages (a client-rendered SPA hurts SEO) |
| Performance | Real optimised images; stop loading every script on every page (naturally solved by Vite code-splitting) |
| Security | Output escaping, input validation, sanitising, secure headers |
| Consistency | Fix vendor/hotel city mismatches and the CSS issues in defects 3 and 4 |

---

## 14. Additional features needed for a real multi-vendor marketplace

1. **Vendor onboarding and KYC**: documents, GSTIN/PAN, bank account verification, approval workflow.
2. **Commission and settlement engine**: per-vendor/category commission, payout cycles, statements, TDS/TCS handling as applicable.
3. **Rate plans**: room-only vs breakfast, refundable vs non-refundable, seasonal and weekend pricing, last-minute deals.
4. **Inventory management**: calendar, bulk update, stop-sell, minimum/maximum stay, overbooking protection.
5. **Booking holds and expiry** for unpaid bookings; idempotent payment handling.
6. **Dispute and refund workflow** between guest, vendor and platform.
7. **Multi-room bookings** with guest allocation per room.
8. **Vendor-side booking operations**: check-in/check-out, no-show, walk-ins (optional).
9. **Notifications**: email/SMS/WhatsApp (provider-agnostic adapter), in-app notifications for vendors and admin.
10. **Reviews and ratings aggregation** computed from real data; vendor replies.
11. **Roles and permissions**: Super Admin sub-roles; vendor staff roles.
12. **Audit logs** for approvals, price changes, refunds, role changes.
13. **Search at scale**: MongoDB indexes, geo queries, optionally Atlas Search later.
14. **Media pipeline**: upload, resize, CDN, moderation.
15. **CMS and marketing**: banners, featured destinations, SEO pages per city, coupons campaigns.
16. **Analytics and reporting** for vendors and admin (exports).
17. **Guest identity capture** at booking (ID type/number handling requires care for privacy and legal compliance).
18. **Legal/compliance**: privacy policy, T&C, cancellation policy, vendor agreement, consent logging, data-retention rules.
19. **Operational**: backups, monitoring, structured logs, environment separation, CI.

---

## Appendix A: Recommended backend architecture

### A.1 Repository layout (monorepo, JavaScript throughout)

```
hotelupwala/
├── legacy-static/            ← your original project, untouched (reference only)
├── docs/                     ← these audit documents
├── server/                   ← Node.js + Express + Mongoose
├── apps/
│   ├── customer-web/         ← React + Vite (customer website)
│   ├── vendor-dashboard/     ← React + Vite
│   └── admin-dashboard/      ← React + Vite
└── packages/
    └── shared/               ← design tokens, API client helpers, validation constants
```
Three separate Vite apps keep the three systems independently deployable, but they share the design tokens so the customer site keeps the existing look. They all call one API.

### A.2 Server structure (layered)

```
server/src/
├── config/        env validation, db connection, constants
├── models/        Mongoose schemas
├── routes/        /api/v1/{public,auth,customer,vendor,admin}
├── controllers/   thin request/response handlers
├── services/      business logic (pricing, availability, booking, payment, refund, payout)
├── middleware/    auth (JWT), requireRole, validate, rateLimit, errorHandler, upload
├── validators/    request schemas
├── integrations/  provider adapters: sms, email, payments, storage (swappable)
├── jobs/          booking-hold expiry, payout runs, reminders
├── utils/         ApiError, asyncHandler, logger, id/sequence generators
└── seed/          imports the audited demo data
```

### A.3 Auth model
- Roles: `customer`, `vendor`, `admin` (and later `vendor_staff`, admin sub-roles).
- Short-lived JWT access token plus rotating refresh token in an httpOnly cookie. Role is carried in the token and checked by a `requireRole()` middleware.
- OTP: hashed code, expiry, attempt counter, resend cooldown.
- Separate login endpoints per audience (`/auth`, `/vendor/auth`, `/admin/auth`) so each dashboard has its own entry and rules.

### A.4 Core collections

| Collection | Purpose | Key fields / notes |
|---|---|---|
| `User` | Customer, vendor owner and admin accounts | role, email, mobile, passwordHash, verified flags, status |
| `Vendor` | Business profile | owner → User, legal/KYC data, bank details, status (pending/approved/suspended), commission |
| `VendorApplication` | Replaces `vendorLeads` | the fields collected by the existing modal, review status |
| `Hotel` | Property listing | vendor, slug, city, category, propertyType, stars, address and geo, amenities, images, policies, check-in/out, status (draft/pending/approved/rejected/unpublished) |
| `RoomType` | Room category | hotel, name, bed, maxGuests, size, amenities, images, basePrice, totalUnits |
| `Inventory` | Per room type per date | roomType, date, total, booked/held, priceOverride, stopSell |
| `Booking` | Reservation | humanId, customer, vendor, hotel, roomType, dates, guests, **server-computed price snapshot**, status, payment ref, cancellation info |
| `Payment` / `Refund` | Gateway transactions | provider ids, status, webhook log |
| `Coupon` / `CouponRedemption` | Offers | type, value, validity, limits, scope (platform/vendor), per-user usage |
| `Review` | Post-stay review | booking, hotel, rating, text, moderation status, vendor reply |
| `Wishlist` | Saved hotels | user, hotel |
| `City`, `Category`, `Amenity` | Master data | replace `CITIES`, `CATS`, facility strings |
| `Payout` | Vendor settlements | vendor, period, gross, commission, net, status |
| `ContactMessage`, `NewsletterSubscriber` | Inbound forms | status, handled by |
| `CmsPage`, `Faq`, `Banner` | Content | slug, body, order |
| `Notification`, `AuditLog`, `Setting` | Operations | |

### A.5 The critical design decisions

1. **Server-authoritative pricing.** The client asks `POST /bookings/quote` and the server returns the breakdown. The booking stores an immutable price snapshot. This removes the editable-total problem found in the prototype.
2. **Atomic inventory.** Reserve by decrementing `Inventory` per night with a conditional update (and a MongoDB transaction across the nights of a stay). This needs MongoDB running as a replica set (Atlas or local replica) from day one.
3. **Booking state machine.** `pending_payment → confirmed → checked_in → completed`, with `cancelled`, `no_show`, `expired` and `refunded` branches. Unpaid holds expire through a scheduled job.
4. **Human-friendly IDs from a sequence**, not from `Date.now()` or array length.
5. **Provider adapters** for SMS, email, payments and storage, so the vendor choice does not leak through the codebase.
6. **API versioning and consistent responses** (`/api/v1`, uniform error envelope, pagination metadata).
7. **Security baseline:** Helmet, CORS allow-list, rate limiting, request validation, Mongo-operator sanitising, bcrypt, secrets via environment variables.

### A.6 Suggested build order (for later instructions; nothing is implemented yet)
1. Server skeleton, config, DB, error handling, auth, roles
2. Master data and hotel/room catalogue plus the seed importer for the audited data
3. Public search and hotel-detail APIs, then the customer React app on top of them
4. Inventory, quote, booking, cancellation; then payments
5. Vendor APIs and dashboard
6. Admin APIs and dashboard
7. Reviews, invoices, notifications, reports, hardening

### A.7 Assumptions I will work from unless you say otherwise
- JavaScript (not TypeScript), npm workspaces, ES modules.
- Payment gateway integrated through an adapter. The specific provider (for example Razorpay) is your call; "Pay at Hotel" stays as a non-gateway option.
- Image storage through an adapter (Cloudinary or S3-compatible).
- OTP on registration and password reset; login uses password plus JWT unless you want OTP on every login as the prototype does.
- Hotels and vendors require admin approval before going live, matching the existing `pending`/`approved` concept.
- Tax and commission rules are configurable settings, not hard-coded, and need your accountant's input before launch.
