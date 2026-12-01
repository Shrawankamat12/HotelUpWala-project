# HotelUpWala — Database Schema (MongoDB / Mongoose)

32 Mongoose models in `server/src/models/`. The **field reference at the bottom is generated from the live schemas** (types, enums, defaults, indexes), so it cannot drift from the code. This page explains the design decisions around it.

## 1. Entity relationships

```
User (customer | vendor | admin)
 ├─1:1─ Vendor ──1:N── Hotel ──1:N── Room ──1:N── RoomInventory (one row per room per night)
 │                      │              │
 │                      │              └── Booking.roomId
 │                      ├── Review (hotelId)         ├── Wishlist (userId, hotelId)
 │                      └── Category / Amenity refs  └── Coupon.applicableHotels
 │
 ├─1:N─ Booking ─1:N─ Payment ─1:N─ Refund
 │         │  └─1:1─ Commission ─► VendorLedger (append-only) ─► Payout
 │         └─ CouponRedemption (1:1 with a booking that used a coupon)
 ├─ RefreshToken (sessions), OTPVerification, PasswordReset
 ├─ Notification, SupportTicket (embedded messages)
 └─ AuditLog (append-only)

Content / config: Category, Amenity, City, Banner, CMSPage, Faq, ContactMessage, Coupon, Settings (singleton), Counter
Idempotency helpers: WebhookEvent, CouponUserCounter
```

## 2. The important design decisions

**Date-wise inventory (`RoomInventory`).** One document per room type per calendar night (`date` = 00:00 UTC of that night). Unique index `{roomId, date}`. Invariant, maintained only by atomic conditional updates:

```
availableRooms = totalRooms − blockedRooms − reservedRooms − bookedRooms     (every term ≥ 0)
```
`reservedRooms` = temporary holds for unpaid bookings; `bookedRooms` = paid bookings; `blockedRooms` = vendor blocks. Every hold/commit/release is a single `updateOne` whose filter contains the capacity check (e.g. `availableRooms ≥ qty`), so two requests can never both take the last room. A stay occupies nights **check-in inclusive → check-out exclusive**.

**Snapshots on `Booking`.** `hotelSnapshot`, `priceSnapshot` (per-night prices), `taxSnapshot` (per-night tax slab used + settings version), `couponSnapshot`, `commissionSnapshot`, `cancellationPolicySnapshot` are copied at booking time. Later edits to a hotel, price, policy, coupon or commission setting never change an existing booking.

**Money.** Rupees as numbers rounded to 2 decimals (`utils/money.js`); the gateway receives integer paise. Prices are computed only on the server (`services/pricingService.js`).

**Ledger, not balances.** `VendorLedger` is append-only (Mongoose hooks reject update/delete; `entryKey` is unique per vendor → idempotent). A vendor’s balance is always a `SUM` over entries: `pendingDelta` (earned, not yet payable), `availableDelta` (payable), `paidDelta` (transferred). No balance is ever stored or accepted from a client.

**Uniqueness is enforced by the database**, not by pre-checks: `User.email` (lower-cased), `User.mobile` (10-digit, partial index), booking number, `{customerId, idempotencyKey}`, `Payment.gatewayOrderId / gatewayPaymentId / webhookEventId`, `Refund.idempotencyKey`, `Review.bookingId` (one review per stay), `Wishlist {userId, hotelId}`, `WebhookEvent {gateway, eventId}`.

**Sensitive data.** Passwords: bcrypt (`select:false`). Bank account number, IFSC and PAN: AES-256-GCM (`utils/crypto.js`, key `ENCRYPTION_KEY`), serialisers return only the last 4 digits; admins with `vendors.view_bank` can decrypt (audit-logged). KYC document URLs/ids are never serialised; documents are stored privately and served only through an admin endpoint. Refresh tokens, OTP codes and reset tokens are stored only as hashes.

**Visibility of properties.** A hotel is customer-visible only when `approvalStatus = approved` AND `isActive` AND `vendorActive` AND not deleted (`Hotel.publicFilter()`); `vendorActive` mirrors the vendor’s approval, so suspending a vendor hides every listing at once.

**TTL indexes** auto-purge: `RefreshToken`, `OTPVerification`, `PasswordReset`, `Notification` (180 days).

## 3. Enumerations

| Concept | Values |
|---|---|
| User role | `customer`, `vendor`, `admin` |
| User status | `active`, `blocked`, `suspended` |
| Vendor approval | `pending`, `under_review`, `approved`, `rejected`, `suspended` |
| Vendor KYC | `not_submitted`, `submitted`, `verified`, `rejected` |
| Hotel approval | `draft`, `pending`, `approved`, `rejected`, `suspended` |
| Booking status | `pending`, `payment_pending`, `confirmed`, `cancelled`, `completed`, `failed`, `refund_pending`, `refunded`, `expired` (transitions in BOOKING_FLOW.md) |
| Payment status (booking) | `unpaid`, `pending`, `paid`, `failed`, `refunded`, `partially_refunded` |
| Payment (gateway txn) | `created`, `authorized`, `captured`, `failed`, `refunded` |
| Refund | `pending`, `processing`, `processed`, `failed` |
| Payout | `requested`, `approved`, `rejected`, `paid`, `failed`, `cancelled` |
| Ledger entry | `booking_credit`, `booking_release`, `refund_reversal`, `payout_hold`, `payout_release`, `payout_paid`, `adjustment` |
| Review | `pending`, `approved`, `rejected` |
| Ticket | `open`, `in_progress`, `resolved`, `closed` |

## 4. Seed data mapping (from the static `data.js`)

| Static site | Database |
|---|---|
| 8 cities | `City` ×8 |
| 8 categories (Luxury, Budget, Resorts, Business, Family, Couple Friendly, Boutique, Beach Resorts) | `Category` ×8; "Resorts" and "Couple Friendly" use a `match` rule (propertyType / coupleFriendly) so they are never empty |
| 13 hotels | `Hotel` ×13 (original names, prices, ratings, review counts); original prices → `Room.compareAtPrice`, discounted prices → `Room.basePrice` |
| 3 room types per hotel | `Room` ×39 (total rooms = the static site’s availability formula) |
| 6 vendors, hotel→vendor rule | `Vendor` ×6 + owner `User`, same relationships |
| Hotel 13 "pending" | seeded `pending` (explicit in `seeds/seed.config.js`) |
| 3 coupons | `Coupon` ×3 (HOTEL10, WELCOME15 first-booking, WEEKEND20 weekend-only) |
| 6 sample reviews | 52 `Review` rows, `seed:true` (excluded from rating recomputation) |
| 7 FAQs, About + policy copy | `Faq` ×7, `CMSPage` (policy pages flagged `isDemoContent`) |
| 60 days of availability | 2,379 `RoomInventory` rows |

Deviation: hotel 8 (“Pink City Family Resort”) has `propertyType: Resort`; coordinates are approximate city centres; images remain external placeholders (`storage: external`).

## 5. Field reference (generated)

### Amenity

Collection: `amenities`

| Field | Type | Notes |
|---|---|---|
| `name` | String | required; unique |
| `slug` | String | required; unique |
| `icon` | String |  |
| `group` | String | enum: hotel, room, both; default: "both" |
| `filterable` | Boolean | default: false |
| `active` | Boolean | default: true |
| `order` | Number | default: 0 |
| `_id` | ObjectId |  |
| `createdAt` | Date |  |
| `updatedAt` | Date |  |

Indexes:

- `{"name":1}` **unique**
- `{"slug":1}` **unique**

### AuditLog

Collection: `auditlogs`

| Field | Type | Notes |
|---|---|---|
| `actorId` | ObjectId → User |  |
| `actorRole` | String |  |
| `action` | String | required |
| `entityType` | String | required |
| `entityId` | ObjectId |  |
| `summary` | String |  |
| `before` | Mixed |  |
| `after` | Mixed |  |
| `meta` | Mixed |  |
| `ip` | String |  |
| `userAgent` | String |  |
| `_id` | ObjectId |  |
| `createdAt` | Date |  |

Indexes:

- `{"actorId":1}`
- `{"action":1}`
- `{"entityType":1,"entityId":1,"createdAt":-1}`
- `{"createdAt":-1}`

### Banner

Collection: `banners`

| Field | Type | Notes |
|---|---|---|
| `title` | String | required |
| `subtitle` | String |  |
| `image.url` | String |  |
| `image.publicId` | String |  |
| `linkUrl` | String |  |
| `placement` | String | enum: hero, offer, promo, footer; default: "hero" |
| `couponCode` | String |  |
| `startsAt` | Date |  |
| `endsAt` | Date |  |
| `order` | Number | default: 0 |
| `active` | Boolean | default: true |
| `_id` | ObjectId |  |
| `createdAt` | Date |  |
| `updatedAt` | Date |  |

Indexes:

- `{"placement":1,"active":1,"order":1}`

### Booking

Collection: `bookings`

| Field | Type | Notes |
|---|---|---|
| `bookingNumber` | String | required; unique |
| `customerId` | ObjectId → User | required |
| `vendorId` | ObjectId → Vendor | required |
| `hotelId` | ObjectId → Hotel | required |
| `roomId` | ObjectId → Room | required |
| `checkIn` | Date | required |
| `checkOut` | Date | required |
| `nights` | Number | required; min 1 |
| `roomQuantity` | Number | required; min 1 |
| `adults` | Number | required; min 1 |
| `children` | Number | default: 0; min 0 |
| `guestDetails.primary.name` | String | required |
| `guestDetails.primary.email` | String | required |
| `guestDetails.primary.mobile` | String | required |
| `guestDetails.guests` | [subdoc] |  |
| `guestDetails.specialRequests` | String |  |
| `guestDetails.arrivalTime` | String |  |
| `hotelSnapshot.hotelName` | String |  |
| `hotelSnapshot.slug` | String |  |
| `hotelSnapshot.address` | Mixed |  |
| `hotelSnapshot.city` | String |  |
| `hotelSnapshot.state` | String |  |
| `hotelSnapshot.checkInTime` | String |  |
| `hotelSnapshot.checkOutTime` | String |  |
| `hotelSnapshot.vendorBusinessName` | String |  |
| `hotelSnapshot.vendorGSTIN` | String |  |
| `hotelSnapshot.image` | String |  |
| `priceSnapshot.roomName` | String |  |
| `priceSnapshot.mealPlan` | String |  |
| `priceSnapshot.bedType` | String |  |
| `priceSnapshot.currency` | String | default: "INR" |
| `priceSnapshot.nightly` | [subdoc] |  |
| `priceSnapshot.roomCharges` | Number |  |
| `priceSnapshot.extraGuestCharges` | Number |  |
| `priceSnapshot.extraGuests` | Number |  |
| `taxSnapshot.ruleDescription` | String |  |
| `taxSnapshot.perNight` | [subdoc] |  |
| `taxSnapshot.totalTax` | Number |  |
| `taxSnapshot.platformFeeTax` | Number |  |
| `taxSnapshot.configVersion` | Number |  |
| `couponSnapshot.couponId` | ObjectId |  |
| `couponSnapshot.code` | String |  |
| `couponSnapshot.discountType` | String |  |
| `couponSnapshot.value` | Number |  |
| `couponSnapshot.maxDiscount` | Number |  |
| `couponSnapshot.fundedBy` | String |  |
| `couponSnapshot.discountAmount` | Number |  |
| `commissionSnapshot.percent` | Number |  |
| `commissionSnapshot.source` | String |  |
| `commissionSnapshot.base` | Number |  |
| `commissionSnapshot.amount` | Number |  |
| `commissionSnapshot.vendorNet` | Number |  |
| `cancellationPolicySnapshot.type` | String |  |
| `cancellationPolicySnapshot.rules` | [subdoc] |  |
| `cancellationPolicySnapshot.description` | String |  |
| `cancellationPolicySnapshot.checkInTime` | String |  |
| `subtotal` | Number | required |
| `discount` | Number | default: 0 |
| `taxes` | Number | default: 0 |
| `platformFee` | Number | default: 0 |
| `totalAmount` | Number | required |
| `paymentStatus` | String | enum: unpaid, pending, paid, failed, refunded, partially_refunded; default: "unpaid" |
| `bookingStatus` | String | enum: pending, payment_pending, confirmed, cancelled, completed, failed, refund_pending, refunded, expired; default: "payment_pending" |
| `statusHistory` | [subdoc] | default: [] |
| `inventoryState` | String | enum: held, booked, released; default: "held" |
| `holdExpiresAt` | Date |  |
| `idempotencyKey` | String |  |
| `vendorApproval.required` | Boolean | default: false |
| `vendorApproval.decidedAt` | Date |  |
| `vendorApproval.decidedBy` | ObjectId |  |
| `vendorApproval.reason` | String |  |
| `confirmedAt` | Date |  |
| `completedAt` | Date |  |
| `checkedInAt` | Date |  |
| `checkedOutAt` | Date |  |
| `noShow` | Boolean | default: false |
| `cancellationReason` | String |  |
| `cancellationRequest.status` | String | enum: none, requested, approved, rejected; default: "none" |
| `cancellationRequest.reason` | String |  |
| `cancellationRequest.requestedAt` | Date |  |
| `cancellationRequest.decidedBy` | ObjectId |  |
| `cancellationRequest.decidedAt` | Date |  |
| `cancellationRequest.refundPercent` | Number |  |
| `cancellationRequest.note` | String |  |
| `cancellationDetails.cancelledBy` | ObjectId |  |
| `cancellationDetails.cancelledByRole` | String |  |
| `cancellationDetails.cancelledAt` | Date |  |
| `cancellationDetails.hoursBeforeCheckIn` | Number |  |
| `cancellationDetails.refundPercent` | Number |  |
| `cancellationDetails.refundAmount` | Number |  |
| `cancellationDetails.penaltyAmount` | Number |  |
| `refundStatus` | String | enum: none, pending, processing, processed, failed; default: "none" |
| `invoice.number` | String |  |
| `invoice.issuedAt` | Date |  |
| `settlementReleasedAt` | Date |  |
| `seed` | Boolean | default: false |
| `_id` | ObjectId |  |
| `createdAt` | Date |  |
| `updatedAt` | Date |  |

Indexes:

- `{"bookingNumber":1}` **unique**
- `{"customerId":1,"createdAt":-1}`
- `{"vendorId":1,"bookingStatus":1,"checkIn":1}`
- `{"hotelId":1,"checkIn":1}`
- `{"bookingStatus":1,"holdExpiresAt":1}`
- `{"bookingStatus":1,"checkOut":1}`
- `{"customerId":1,"idempotencyKey":1}` **unique** partial {"idempotencyKey":{"$type":"string"}}
- `{"createdAt":-1}`

### CMSPage

Collection: `cmspages`

| Field | Type | Notes |
|---|---|---|
| `slug` | String | required; unique |
| `title` | String | required |
| `content` | String | default: "" |
| `sections` | [subdoc] |  |
| `metaTitle` | String |  |
| `metaDescription` | String |  |
| `published` | Boolean | default: false |
| `isDemoContent` | Boolean | default: false |
| `updatedBy` | ObjectId → User |  |
| `_id` | ObjectId |  |
| `createdAt` | Date |  |
| `updatedAt` | Date |  |

Indexes:

- `{"slug":1}` **unique**

### Category

Collection: `categories`

| Field | Type | Notes |
|---|---|---|
| `name` | String | required; unique |
| `slug` | String | required; unique |
| `icon` | String |  |
| `image.url` | String |  |
| `image.publicId` | String |  |
| `description` | String |  |
| `match.field` | String | enum: category, coupleFriendly, propertyType; default: "category" |
| `match.value` | String |  |
| `order` | Number | default: 0 |
| `active` | Boolean | default: true |
| `_id` | ObjectId |  |
| `createdAt` | Date |  |
| `updatedAt` | Date |  |

Indexes:

- `{"name":1}` **unique**
- `{"slug":1}` **unique**

### City

Collection: `cities`

| Field | Type | Notes |
|---|---|---|
| `name` | String | required |
| `key` | String | required; unique |
| `state` | String |  |
| `country` | String | default: "India" |
| `image.url` | String |  |
| `image.publicId` | String |  |
| `popular` | Boolean | default: false |
| `active` | Boolean | default: true |
| `order` | Number | default: 0 |
| `_id` | ObjectId |  |
| `createdAt` | Date |  |
| `updatedAt` | Date |  |

Indexes:

- `{"key":1}` **unique**

### Commission

Collection: `commissions`

| Field | Type | Notes |
|---|---|---|
| `bookingId` | ObjectId → Booking | required; unique |
| `vendorId` | ObjectId → Vendor | required |
| `hotelId` | ObjectId → Hotel | required |
| `percent` | Number | required |
| `source` | String | required; enum: platform_default, vendor_custom |
| `base` | Number | required |
| `amount` | Number | required |
| `vendorNet` | Number | required |
| `reversedAmount` | Number | default: 0 |
| `status` | String | enum: accrued, partially_reversed, reversed; default: "accrued" |
| `_id` | ObjectId |  |
| `createdAt` | Date |  |
| `updatedAt` | Date |  |

Indexes:

- `{"bookingId":1}` **unique**
- `{"vendorId":1}`
- `{"createdAt":-1}`

### ContactMessage

Collection: `contactmessages`

| Field | Type | Notes |
|---|---|---|
| `name` | String | required |
| `email` | String | required |
| `mobile` | String |  |
| `subject` | String |  |
| `message` | String | required |
| `status` | String | enum: new, in_progress, resolved, spam; default: "new" |
| `adminNote` | String |  |
| `handledBy` | ObjectId → User |  |
| `ip` | String |  |
| `_id` | ObjectId |  |
| `createdAt` | Date |  |
| `updatedAt` | Date |  |

Indexes:

- `{"status":1,"createdAt":-1}`

### Counter

Collection: `counters`

| Field | Type | Notes |
|---|---|---|
| `_id` | String |  |
| `seq` | Number | default: 0 |

### Coupon

Collection: `coupons`

| Field | Type | Notes |
|---|---|---|
| `code` | String | required; unique |
| `title` | String |  |
| `description` | String |  |
| `discountType` | String | required; enum: percentage, flat |
| `value` | Number | required; min 0 |
| `maxDiscount` | Number | min 0 |
| `minBookingAmount` | Number | default: 0; min 0 |
| `validFrom` | Date |  |
| `validTill` | Date |  |
| `usageLimit` | Number | min 1 |
| `perUserLimit` | Number | default: 1; min 1 |
| `usedCount` | Number | default: 0 |
| `firstBookingOnly` | Boolean | default: false |
| `weekendOnly` | Boolean | default: false |
| `applicableHotels` | [Mixed] |  |
| `applicableCities` | [String] |  |
| `fundedBy` | String | enum: platform, vendor; default: "platform" |
| `isPublic` | Boolean | default: true |
| `active` | Boolean | default: true |
| `seed` | Boolean | default: false |
| `_id` | ObjectId |  |
| `createdAt` | Date |  |
| `updatedAt` | Date |  |

Indexes:

- `{"code":1}` **unique**
- `{"active":1,"isPublic":1,"validTill":1}`

### CouponRedemption

Collection: `couponredemptions`

| Field | Type | Notes |
|---|---|---|
| `couponId` | ObjectId → Coupon | required |
| `userId` | ObjectId → User | required |
| `bookingId` | ObjectId → Booking | required; unique |
| `discountAmount` | Number |  |
| `status` | String | enum: reserved, applied, released; default: "reserved" |
| `_id` | ObjectId |  |
| `createdAt` | Date |  |
| `updatedAt` | Date |  |

Indexes:

- `{"bookingId":1}` **unique**
- `{"couponId":1,"userId":1}`

### CouponUserCounter

Collection: `couponusercounters`

| Field | Type | Notes |
|---|---|---|
| `couponId` | ObjectId | required |
| `userId` | ObjectId | required |
| `count` | Number | default: 0 |
| `_id` | ObjectId |  |

Indexes:

- `{"couponId":1,"userId":1}` **unique**

### Faq

Collection: `faqs`

| Field | Type | Notes |
|---|---|---|
| `question` | String | required |
| `answer` | String | required |
| `category` | String | default: "general" |
| `order` | Number | default: 0 |
| `active` | Boolean | default: true |
| `_id` | ObjectId |  |
| `createdAt` | Date |  |
| `updatedAt` | Date |  |

Indexes:

- `{"active":1,"category":1,"order":1}`

### Hotel

Collection: `hotels`

| Field | Type | Notes |
|---|---|---|
| `vendorId` | ObjectId → Vendor | required |
| `hotelName` | String | required |
| `slug` | String | required; unique |
| `description` | String |  |
| `highlights` | [String] |  |
| `category` | ObjectId → Category | required |
| `propertyType` | String | enum: Hotel, Resort, Boutique Hotel, Budget Inn, Homestay, Villa, Hostel, Guest House; default: "Hotel" |
| `address.line1` | String | required |
| `address.line2` | String |  |
| `address.locality` | String |  |
| `city` | String | required |
| `cityKey` | String | required |
| `state` | String | required |
| `country` | String | default: "India" |
| `postalCode` | String |  |
| `latitude` | Number | min -90; max 90 |
| `longitude` | Number | min -180; max 180 |
| `location.type` | String | enum: Point |
| `location.coordinates` | [Number] |  |
| `starRating` | Number | required; min 1; max 5 |
| `images` | [subdoc] | default: [] |
| `amenities` | [Mixed] |  |
| `facilities` | [String] |  |
| `checkInTime` | String | default: "14:00" |
| `checkOutTime` | String | default: "11:00" |
| `policies.idRequired` | Boolean | default: true |
| `policies.petsAllowed` | Boolean | default: false |
| `policies.smokingAllowed` | Boolean | default: false |
| `policies.childPolicy` | String |  |
| `policies.extraBedPolicy` | String |  |
| `policies.other` | [String] |  |
| `cancellationPolicy` | Embedded |  |
| `contact.phone` | String |  |
| `contact.email` | String |  |
| `contact.website` | String |  |
| `instantBooking` | Boolean | default: true |
| `coupleFriendly` | Boolean | default: false |
| `approvalStatus` | String | enum: draft, pending, approved, rejected, suspended; default: "draft" |
| `rejectionReason` | String |  |
| `suspensionReason` | String |  |
| `submittedAt` | Date |  |
| `approvedAt` | Date |  |
| `approvedBy` | ObjectId → User |  |
| `reviewFlag` | Boolean | default: false |
| `featured` | Boolean | default: false |
| `isActive` | Boolean | default: true |
| `vendorActive` | Boolean | default: false |
| `deletedAt` | Date |  |
| `startingPrice` | Number | default: 0 |
| `averageRating` | Number | default: 0; min 0; max 10 |
| `totalReviews` | Number | default: 0 |
| `ratingBase.rating` | Number | default: 0 |
| `ratingBase.count` | Number | default: 0 |
| `seed` | Boolean | default: false |
| `_id` | ObjectId |  |
| `createdAt` | Date |  |
| `updatedAt` | Date |  |

Indexes:

- `{"vendorId":1}`
- `{"slug":1}` **unique**
- `{"cityKey":1}`
- `{"approvalStatus":1}`
- `{"approvalStatus":1,"isActive":1,"vendorActive":1,"cityKey":1,"startingPrice":1}`
- `{"approvalStatus":1,"isActive":1,"vendorActive":1,"featured":-1,"averageRating":-1}`
- `{"approvalStatus":1,"isActive":1,"vendorActive":1,"hotelName":1}`
- `{"category":1}`
- `{"location":"2dsphere"}` sparse
- `{"vendorId":1,"approvalStatus":1}`

### Notification

Collection: `notifications`

| Field | Type | Notes |
|---|---|---|
| `userId` | ObjectId → User | required |
| `type` | String | required |
| `title` | String | required |
| `message` | String | required |
| `data` | Mixed |  |
| `readAt` | Date |  |
| `_id` | ObjectId |  |
| `createdAt` | Date |  |
| `updatedAt` | Date |  |

Indexes:

- `{"userId":1,"readAt":1,"createdAt":-1}`
- `{"createdAt":1}` TTL 15552000s

### OTPVerification

Collection: `otpverifications`

| Field | Type | Notes |
|---|---|---|
| `userId` | ObjectId → User |  |
| `channel` | String | required; enum: email, mobile |
| `target` | String | required |
| `purpose` | String | required; enum: register, verify_contact, login, password_reset |
| `codeHash` | String | required |
| `salt` | String | required |
| `expiresAt` | Date | required |
| `attempts` | Number | default: 0 |
| `maxAttempts` | Number | default: 5 |
| `consumedAt` | Date |  |
| `resendCount` | Number | default: 0 |
| `lastSentAt` | Date |  |
| `_id` | ObjectId |  |
| `createdAt` | Date |  |
| `updatedAt` | Date |  |

Indexes:

- `{"userId":1}`
- `{"target":1,"purpose":1,"createdAt":-1}`
- `{"expiresAt":1}` TTL 3600s

### PasswordReset

Collection: `passwordresets`

| Field | Type | Notes |
|---|---|---|
| `userId` | ObjectId → User | required |
| `tokenHash` | String | required; unique |
| `expiresAt` | Date | required |
| `usedAt` | Date |  |
| `requestIp` | String |  |
| `_id` | ObjectId |  |
| `createdAt` | Date |  |
| `updatedAt` | Date |  |

Indexes:

- `{"userId":1}`
- `{"tokenHash":1}` **unique**
- `{"expiresAt":1}` TTL 0s

### Payment

Collection: `payments`

| Field | Type | Notes |
|---|---|---|
| `bookingId` | ObjectId → Booking | required |
| `customerId` | ObjectId → User | required |
| `gateway` | String | required; enum: razorpay, mock |
| `gatewayOrderId` | String | required; unique |
| `gatewayPaymentId` | String |  |
| `amount` | Number | required |
| `amountPaise` | Number | required |
| `currency` | String | default: "INR" |
| `status` | String | enum: created, authorized, captured, failed, refunded; default: "created" |
| `signatureVerified` | Boolean | default: false |
| `webhookEventId` | String |  |
| `idempotencyKey` | String |  |
| `paymentMethod` | String |  |
| `failureReason` | String |  |
| `capturedAt` | Date |  |
| `refundedAmount` | Number | default: 0 |
| `raw` | Mixed | hidden (select:false) |
| `_id` | ObjectId |  |
| `createdAt` | Date |  |
| `updatedAt` | Date |  |

Indexes:

- `{"bookingId":1}`
- `{"customerId":1}`
- `{"gatewayOrderId":1}` **unique**
- `{"gatewayPaymentId":1}` **unique** partial {"gatewayPaymentId":{"$type":"string"}}
- `{"webhookEventId":1}` **unique** partial {"webhookEventId":{"$type":"string"}}
- `{"idempotencyKey":1}` **unique** partial {"idempotencyKey":{"$type":"string"}}
- `{"status":1,"createdAt":-1}`

### Payout

Collection: `payouts`

| Field | Type | Notes |
|---|---|---|
| `payoutNumber` | String | required; unique |
| `vendorId` | ObjectId → Vendor | required |
| `amount` | Number | required; min 1 |
| `status` | String | enum: requested, approved, rejected, paid, failed, cancelled; default: "requested" |
| `requestedBy` | ObjectId → User |  |
| `requestNote` | String |  |
| `bankSnapshot.accountHolderName` | String |  |
| `bankSnapshot.accountLast4` | String |  |
| `bankSnapshot.bankName` | String |  |
| `bankSnapshot.ifscLast4` | String |  |
| `reviewedBy` | ObjectId → User |  |
| `reviewedAt` | Date |  |
| `rejectionReason` | String |  |
| `paidAt` | Date |  |
| `paymentReference` | String |  |
| `paymentMode` | String | enum: bank_transfer, upi, cheque, other |
| `adminNote` | String |  |
| `_id` | ObjectId |  |
| `createdAt` | Date |  |
| `updatedAt` | Date |  |

Indexes:

- `{"payoutNumber":1}` **unique**
- `{"vendorId":1}`
- `{"status":1,"createdAt":-1}`

### RefreshToken

Collection: `refreshtokens`

| Field | Type | Notes |
|---|---|---|
| `userId` | ObjectId → User | required |
| `familyId` | String | required |
| `tokenHash` | String | required; unique |
| `audience` | String | required |
| `expiresAt` | Date | required |
| `revokedAt` | Date |  |
| `revokedReason` | String |  |
| `replacedByHash` | String |  |
| `userAgent` | String |  |
| `ip` | String |  |
| `_id` | ObjectId |  |
| `createdAt` | Date |  |
| `updatedAt` | Date |  |

Indexes:

- `{"userId":1}`
- `{"familyId":1}`
- `{"tokenHash":1}` **unique**
- `{"expiresAt":1}` TTL 0s

### Refund

Collection: `refunds`

| Field | Type | Notes |
|---|---|---|
| `bookingId` | ObjectId → Booking | required |
| `paymentId` | ObjectId → Payment | required |
| `customerId` | ObjectId → User | required |
| `vendorId` | ObjectId → Vendor | required |
| `amount` | Number | required; min 0 |
| `amountPaise` | Number | required |
| `refundPercent` | Number |  |
| `reason` | String | required |
| `type` | String | enum: cancellation, vendor_rejected, late_payment_no_inventory, admin_manual; default: "cancellation" |
| `status` | String | enum: pending, processing, processed, failed; default: "pending" |
| `gatewayRefundId` | String |  |
| `initiatedBy` | ObjectId → User |  |
| `processedAt` | Date |  |
| `failureReason` | String |  |
| `attempts` | Number | default: 0 |
| `idempotencyKey` | String | required; unique |
| `_id` | ObjectId |  |
| `createdAt` | Date |  |
| `updatedAt` | Date |  |

Indexes:

- `{"bookingId":1}`
- `{"customerId":1}`
- `{"idempotencyKey":1}` **unique**
- `{"status":1,"createdAt":-1}`
- `{"gatewayRefundId":1}` **unique** partial {"gatewayRefundId":{"$type":"string"}}

### Review

Collection: `reviews`

| Field | Type | Notes |
|---|---|---|
| `hotelId` | ObjectId → Hotel | required |
| `vendorId` | ObjectId → Vendor | required |
| `customerId` | ObjectId → User | required |
| `bookingId` | ObjectId → Booking |  |
| `rating` | Number | required; min 1; max 5 |
| `title` | String |  |
| `comment` | String | required |
| `subRatings.cleanliness` | Number | min 1; max 5 |
| `subRatings.service` | Number | min 1; max 5 |
| `subRatings.location` | Number | min 1; max 5 |
| `subRatings.value` | Number | min 1; max 5 |
| `status` | String | enum: pending, approved, rejected; default: "pending" |
| `moderationNote` | String |  |
| `moderatedBy` | ObjectId → User |  |
| `moderatedAt` | Date |  |
| `vendorReply.text` | String |  |
| `vendorReply.repliedAt` | Date |  |
| `verifiedStay` | Boolean | default: true |
| `seed` | Boolean | default: false |
| `_id` | ObjectId |  |
| `createdAt` | Date |  |
| `updatedAt` | Date |  |

Indexes:

- `{"hotelId":1}`
- `{"bookingId":1}` **unique** partial {"bookingId":{"$type":"objectId"}}
- `{"hotelId":1,"status":1,"createdAt":-1}`

### Room

Collection: `rooms`

| Field | Type | Notes |
|---|---|---|
| `hotelId` | ObjectId → Hotel | required |
| `vendorId` | ObjectId → Vendor | required |
| `roomName` | String | required |
| `roomDescription` | String |  |
| `bedType` | String |  |
| `maxAdults` | Number | required; min 1; max 20 |
| `maxChildren` | Number | default: 0; min 0; max 20 |
| `maxGuests` | Number | required; min 1; max 30 |
| `baseOccupancy` | Number | default: 2; min 1 |
| `roomSize` | String |  |
| `totalRooms` | Number | required; min 1; max 500 |
| `basePrice` | Number | required; min 0 |
| `compareAtPrice` | Number | min 0 |
| `extraGuestPrice` | Number | default: 0; min 0 |
| `amenities` | [Mixed] |  |
| `mealPlan` | String | enum: room_only, breakfast, half_board, full_board, all_inclusive; default: "room_only" |
| `images` | [subdoc] |  |
| `cancellationPolicy` | Embedded |  |
| `active` | Boolean | default: true |
| `deletedAt` | Date |  |
| `seed` | Boolean | default: false |
| `_id` | ObjectId |  |
| `createdAt` | Date |  |
| `updatedAt` | Date |  |

Indexes:

- `{"hotelId":1}`
- `{"vendorId":1}`
- `{"hotelId":1,"active":1}`

### RoomInventory

Collection: `roominventories`

| Field | Type | Notes |
|---|---|---|
| `hotelId` | ObjectId → Hotel | required |
| `roomId` | ObjectId → Room | required |
| `vendorId` | ObjectId → Vendor | required |
| `date` | Date | required |
| `totalRooms` | Number | required; min 0 |
| `availableRooms` | Number | required; min 0 |
| `blockedRooms` | Number | default: 0; min 0 |
| `reservedRooms` | Number | default: 0; min 0 |
| `bookedRooms` | Number | default: 0; min 0 |
| `price` | Number | required; min 0 |
| `extraGuestPrice` | Number | default: 0; min 0 |
| `minNights` | Number | default: 1; min 1 |
| `status` | String | enum: open, closed; default: "open" |
| `_id` | ObjectId |  |
| `createdAt` | Date |  |
| `updatedAt` | Date |  |

Indexes:

- `{"roomId":1,"date":1}` **unique**
- `{"hotelId":1,"date":1}`
- `{"vendorId":1,"date":1}`
- `{"date":1}`

### Settings

Collection: `settings`

| Field | Type | Notes |
|---|---|---|
| `key` | String | unique; default: "platform" |
| `version` | Number | default: 1 |
| `currency` | String | default: "INR" |
| `commissionDefaultPercent` | Number | default: 15; min 0; max 100 |
| `platformFee` | Number | default: 99; min 0 |
| `platformFeeTaxPercent` | Number | default: 0; min 0; max 100 |
| `taxSlabs` | [subdoc] | default: [{"upTo":7500,"ratePercent":5},{"ratePercent":18}] |
| `taxLabel` | String | default: "GST" |
| `holdMinutes` | Number | default: 15; min 3; max 120 |
| `settlementDelayDays` | Number | default: 1; min 0; max 30 |
| `minPayoutAmount` | Number | default: 1000; min 1 |
| `maxStayNights` | Number | default: 30 |
| `maxAdvanceDays` | Number | default: 365 |
| `maxRoomsPerBooking` | Number | default: 5 |
| `inventoryHorizonDays` | Number | default: 365 |
| `requireVerifiedContactToBook` | Boolean | default: true |
| `reviewAutoApprove` | Boolean | default: false |
| `reviewWindowDays` | Number | default: 90 |
| `contact.phone` | String |  |
| `contact.email` | String |  |
| `contact.address` | String |  |
| `updatedBy` | ObjectId → User |  |
| `_id` | ObjectId |  |
| `createdAt` | Date |  |
| `updatedAt` | Date |  |

Indexes:

- `{"key":1}` **unique**

### SupportTicket

Collection: `supporttickets`

| Field | Type | Notes |
|---|---|---|
| `ticketNumber` | String | required; unique |
| `userId` | ObjectId → User | required |
| `userRole` | String | required; enum: customer, vendor |
| `bookingId` | ObjectId → Booking |  |
| `subject` | String | required |
| `category` | String | enum: booking, payment, refund, property, account, payout, other; default: "other" |
| `priority` | String | enum: low, normal, high; default: "normal" |
| `status` | String | enum: open, in_progress, resolved, closed; default: "open" |
| `messages` | [subdoc] | default: [] |
| `assignedTo` | ObjectId → User |  |
| `resolvedAt` | Date |  |
| `_id` | ObjectId |  |
| `createdAt` | Date |  |
| `updatedAt` | Date |  |

Indexes:

- `{"ticketNumber":1}` **unique**
- `{"userId":1}`
- `{"status":1,"createdAt":-1}`

### User

Collection: `users`

| Field | Type | Notes |
|---|---|---|
| `name` | String | required |
| `email` | String | required |
| `mobile` | String |  |
| `password` | String | required; hidden (select:false) |
| `profileImage.url` | String |  |
| `profileImage.publicId` | String |  |
| `role` | String | enum: customer, vendor, admin; default: "customer" |
| `emailVerified` | Boolean | default: false |
| `mobileVerified` | Boolean | default: false |
| `status` | String | enum: active, blocked, suspended; default: "active" |
| `statusReason` | String |  |
| `address` | Embedded |  |
| `savedAddresses` | [subdoc] | default: [] |
| `lastLogin` | Date |  |
| `permissions` | [Mixed] | default: [] |
| `isSuperAdmin` | Boolean | default: false |
| `tokenVersion` | Number | default: 0 |
| `failedLoginAttempts` | Number | default: 0 |
| `lockUntil` | Date |  |
| `passwordChangedAt` | Date |  |
| `_id` | ObjectId |  |
| `createdAt` | Date |  |
| `updatedAt` | Date |  |

Indexes:

- `{"role":1}`
- `{"status":1}`
- `{"email":1}` **unique**
- `{"mobile":1}` **unique** partial {"mobile":{"$type":"string"}}
- `{"role":1,"status":1,"createdAt":-1}`

### Vendor

Collection: `vendors`

| Field | Type | Notes |
|---|---|---|
| `userId` | ObjectId → User | required; unique |
| `businessName` | String | required |
| `ownerName` | String | required |
| `businessEmail` | String | required |
| `businessMobile` | String | required |
| `businessAddress.line1` | String |  |
| `businessAddress.line2` | String |  |
| `businessAddress.city` | String |  |
| `businessAddress.state` | String |  |
| `businessAddress.postalCode` | String |  |
| `businessAddress.country` | String | default: "India" |
| `about` | String |  |
| `logo.url` | String |  |
| `logo.publicId` | String |  |
| `GSTIN` | String |  |
| `pan.nameOnPan` | String |  |
| `pan.numberEnc` | String |  |
| `pan.last4` | String |  |
| `kycDocuments` | [subdoc] | default: [] |
| `kycStatus` | String | enum: not_submitted, submitted, verified, rejected; default: "not_submitted" |
| `kycSubmittedAt` | Date |  |
| `kycReviewedAt` | Date |  |
| `kycRemarks` | String |  |
| `bank.accountHolderName` | String |  |
| `bank.accountNumberEnc` | String |  |
| `bank.ifscEnc` | String |  |
| `bank.accountLast4` | String |  |
| `bank.bankName` | String |  |
| `bank.branch` | String |  |
| `bank.upiId` | String |  |
| `approvalStatus` | String | enum: pending, under_review, approved, rejected, suspended; default: "pending" |
| `rejectionReason` | String |  |
| `suspensionReason` | String |  |
| `approvedBy` | ObjectId → User |  |
| `approvedAt` | Date |  |
| `commission.mode` | String | enum: default, custom; default: "default" |
| `commission.percent` | Number | min 0; max 100 |
| `commission.setBy` | ObjectId → User |  |
| `commission.setAt` | Date |  |
| `rating` | Number | default: 0 |
| `balanceLock.token` | String |  |
| `balanceLock.until` | Date |  |
| `_id` | ObjectId |  |
| `createdAt` | Date |  |
| `updatedAt` | Date |  |

Indexes:

- `{"userId":1}` **unique**
- `{"approvalStatus":1}`
- `{"approvalStatus":1,"createdAt":-1}`
- `{"businessName":1}`

### VendorLedger

Collection: `vendorledgers`

| Field | Type | Notes |
|---|---|---|
| `vendorId` | ObjectId → Vendor | required |
| `type` | String | required; enum: booking_credit, booking_release, refund_reversal, payout_hold, payout_release, payout_paid, adjustment |
| `entryKey` | String | required |
| `pendingDelta` | Number | default: 0 |
| `availableDelta` | Number | default: 0 |
| `paidDelta` | Number | default: 0 |
| `grossAmount` | Number | default: 0 |
| `commissionAmount` | Number | default: 0 |
| `bookingId` | ObjectId → Booking |  |
| `payoutId` | ObjectId → Payout |  |
| `refundId` | ObjectId → Refund |  |
| `description` | String |  |
| `createdBy` | ObjectId → User |  |
| `_id` | ObjectId |  |
| `createdAt` | Date |  |

Indexes:

- `{"vendorId":1,"entryKey":1}` **unique**
- `{"vendorId":1,"createdAt":-1}`
- `{"bookingId":1}`

### WebhookEvent

Collection: `webhookevents`

| Field | Type | Notes |
|---|---|---|
| `gateway` | String | required |
| `eventId` | String | required |
| `eventType` | String |  |
| `status` | String | enum: received, processed, ignored, failed; default: "received" |
| `error` | String |  |
| `processedAt` | Date |  |
| `payload` | Mixed | hidden (select:false) |
| `_id` | ObjectId |  |
| `createdAt` | Date |  |
| `updatedAt` | Date |  |

Indexes:

- `{"gateway":1,"eventId":1}` **unique**

### Wishlist

Collection: `wishlists`

| Field | Type | Notes |
|---|---|---|
| `userId` | ObjectId → User | required |
| `hotelId` | ObjectId → Hotel | required |
| `_id` | ObjectId |  |
| `createdAt` | Date |  |

Indexes:

- `{"userId":1,"hotelId":1}` **unique**
- `{"userId":1,"createdAt":-1}`

