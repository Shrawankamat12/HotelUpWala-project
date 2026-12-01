# HotelUpWala — Booking Flow & State Machine

## 1. Happy path

| #   | Step      | API                                                           | What the server does                                                                                                                                                                                                  |
| --- | --------- | ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Search    | `GET /hotels?...&checkIn&checkOut`                            | hotels with a room free for **every** night                                                                                                                                                                           |
| 2   | Pick room | `GET /hotels/:id` or `/hotels/:id/rooms/:roomId/availability` | per-night prices, rooms left                                                                                                                                                                                          |
| 3   | Quote     | `POST /bookings/quote`                                        | re-checks availability for each night (check-in inclusive, check-out exclusive), capacity, min-stay; validates coupon; computes price, tax, platform fee, commission. **No client price is accepted.**                |
| 4   | Book      | `POST /bookings` + `Idempotency-Key`                          | in one transaction: **hold** rooms (`available → reserved`), create booking `payment_pending` with a hold expiry (default 15 min), reserve coupon; then create the gateway order                                      |
| 5   | Pay       | customer pays in Razorpay Checkout                            | —                                                                                                                                                                                                                     |
| 6   | Verify    | `POST /payments/verify` and/or webhook `payment.captured`     | signature check → gateway lookup (status, amount, order) → **compare-and-set** `payment_pending → confirmed`, **commit** rooms (`reserved → booked`), issue invoice number, credit vendor ledger, mark coupon applied |
| 7   | Notify    | —                                                             | in-app + Socket.IO + e-mail to guest and vendor                                                                                                                                                                       |

If the hotel has `instantBooking=false`, step 6 moves the booking to `pending` (paid, awaiting the vendor). The vendor’s `accept` → `confirmed` (+ledger credit); `reject` → automatic **100 % refund incl. platform fee**.

## 2. State machine (`constants/index.js → BOOKING_TRANSITIONS`; enforced by `assertTransition`)

| From                              | Allowed to                                 | Trigger                                                                             |
| --------------------------------- | ------------------------------------------ | ----------------------------------------------------------------------------------- |
| `payment_pending`                 | `confirmed`                                | payment captured (instant-booking hotel)                                            |
|                                   | `pending`                                  | payment captured, hotel requires vendor acceptance                                  |
|                                   | `failed`                                   | customer abandons checkout / gateway order could not be created                     |
|                                   | `expired`                                  | hold timeout job                                                                    |
| `pending`                         | `confirmed`                                | vendor accepts                                                                      |
|                                   | `cancelled`                                | vendor rejects / customer or admin cancels                                          |
| `confirmed`                       | `cancelled`                                | customer, vendor, admin cancel; vendor marks no-show                                |
|                                   | `completed`                                | vendor check-out, or auto-complete job                                              |
| `cancelled`                       | `refund_pending`                           | a refund amount > 0 was created                                                     |
| `refund_pending`                  | `refunded`                                 | gateway refund processed                                                            |
| `expired`                         | `confirmed` / `pending` / `refund_pending` | payment arrives late: rooms re-taken if still free, otherwise automatic full refund |
| `failed`, `completed`, `refunded` | —                                          | terminal                                                                            |

Meaning of `pending`: _paid, waiting for the hotel_ (not “just created”). Every transition is a conditional update on the expected current status and is recorded in `statusHistory`. An illegal or lost-race transition returns `409 ILLEGAL_TRANSITION / STATE_CONFLICT`. Other lifecycle facts: `checkedInAt`, `checkedOutAt`, `noShow`, `cancellationRequest`, `refundStatus` (`none|pending|processing|processed|failed`).

## 3. Preventing double booking

- Capacity is checked **inside** the atomic update (`availableRooms ≥ qty`, `status:'open'`), once per night, in one transaction (all nights or none).
- Tests: 50 parallel holds on a 3-room type → exactly 3 succeed; 25 customers for 5 rooms → exactly 5 bookings; 2–4 customers for the last room → exactly one wins and the others get `409 ROOM_UNAVAILABLE`; overlapping stays conflict, adjacent stays (check-in on the previous guest’s departure day) succeed.
- Retries: the same `Idempotency-Key` (even 3 parallel requests) yields one booking, one hold, one gateway order.
- Payment confirmation races (verify endpoint + webhook, repeated webhooks): exactly one commit, one invoice, one ledger credit.

## 4. Holds & expiry

`holdExpiresAt = now + Settings.holdMinutes`. The `expire-holds` job (every minute) moves overdue `payment_pending` bookings to `expired` and gives back rooms and the coupon. A payment that arrives after expiry is **never lost**: the server tries to re-acquire the rooms; if they were sold meanwhile it creates a full automatic refund.

## 5. Pricing (server-side, `pricingService.js`)

```
per night:  room price (date-wise inventory price) × rooms  +  extra-guest charge
            extra guests = max(0, adults+children − baseOccupancy × rooms)  ×  extraGuestPrice
subtotal    = Σ nights
discount    = coupon (percentage with max cap, or flat; min booking amount; ≤ subtotal)
taxes       = Σ per night  taxable(after discount share) × slab rate(per-room nightly tariff)   [Settings.taxSlabs]
total       = subtotal − discount + taxes + platformFee
commission  = (subtotal − vendor-funded discount) × commission %   → vendorNet = base − commission
```

Settings defaults (all editable by an admin, snapshot stored on each booking): commission 15 %, platform fee ₹99, tax slabs ≤ ₹7,500/room-night 5 %, above 18 %. **These tax figures are configurable placeholders — confirm GST/TCS treatment with a tax adviser before launch.**

Example (the brief’s numbers, platform fee/tax excluded): ₹5,000 room value, 15 % → commission ₹750, vendor ₹4,250 (asserted by a test).

## 6. Coupons

Validity window, `usageLimit`, `perUserLimit`, `minBookingAmount`, `maxDiscount`, `firstBookingOnly`, `weekendOnly` (stay includes a Fri/Sat night), applicable hotels/cities, `fundedBy` platform|vendor. Total and per-user limits are enforced by atomic counters, so they hold under concurrent checkouts; a released hold returns the coupon.

## 7. Cancellation & refund eligibility

Policy (hotel-level, optionally overridden per room) is **snapshotted** on the booking. Rule: “cancelled at least _N_ hours before check-in (hotel check-in time, IST) → refund _P_ %”; the highest satisfied notice wins, otherwise 0 %.

| Preset           | Rules                                    |
| ---------------- | ---------------------------------------- |
| `free`           | ≥ 24 h → 100 %, else 0 %                 |
| `moderate`       | ≥ 72 h → 100 %, ≥ 24 h → 50 %, else 0 %  |
| `strict`         | ≥ 168 h → 100 %, ≥ 72 h → 50 %, else 0 % |
| `non_refundable` | 0 %                                      |
| `custom`         | vendor-defined rules                     |

Refundable base = total − platform fee − tax on fee (the platform fee is kept) — except **hotel-initiated cancellations / rejections and automatic late-payment refunds, which refund 100 % including the fee**. After check-in time a customer must use `POST /bookings/:id/cancellation-request`; an admin approves (with any refund %) or declines; the vendor can see requests. No-show (vendor, after check-in time): no refund, vendor keeps earnings. `GET /bookings/:id/cancellation-preview` shows the exact amount before the customer confirms.

## 8. Lifecycle after payment

`confirmed` → vendor **check-in** (from the arrival date) → **check-out** → `completed` (or the auto-complete job). Funds: ledger `booking_credit` (pending) at confirmation → `booking_release` (available) after check-out + `settlementDelayDays` → payout. Reviews open once the stay is `completed` (within 90 days, one per booking, moderated).
