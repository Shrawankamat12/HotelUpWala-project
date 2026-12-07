# HotelUpWala — Payment, Refund, Commission & Payout Flow

## 1. Razorpay integration (structure + mock)

| Concern | Implementation |
|---|---|
| Create order | `POST /bookings` (and `POST /payments/orders` to re-fetch) → `gateway.createOrder(amountPaise, receipt=bookingNumber, notes)`; one `Payment` row per order (`status: created`); retries reuse the same order |
| Checkout result | `POST /payments/verify` `{razorpay_order_id, razorpay_payment_id, razorpay_signature}` |
| Signature | `HMAC-SHA256(key_secret, "order_id|payment_id")`, compared in constant time (own implementation, as Razorpay documents) |
| Authoritative check | after the signature, the server **fetches the payment from the gateway** and requires `order_id`, `amount`, `currency` to match the stored order and `status = captured` (authorized → captured via API). The booking is **never** confirmed from the browser’s word alone. |
| Failure | `payment.failed` webhook / `POST /payments/failure` → `Payment.status = failed` + reason; booking stays `payment_pending` so the customer can retry on the same order until the hold expires |
| Order setup failure | If gateway order creation fails, the unpaid hold is released. Retrying the checkout with the same idempotency key starts a fresh booking rather than replaying the failed one |
| Webhook | `POST /payments/webhook`: HMAC-SHA256 of the **raw body** with `RAZORPAY_WEBHOOK_SECRET` (`X-Razorpay-Signature`); `WebhookEvent {gateway,eventId}` unique → duplicates return 200 `duplicate:true`; failed processing returns non-2xx so Razorpay retries (re-processing is idempotent) |
| Events | `payment.captured`, `order.paid`, `payment.authorized`, `payment.failed`, `refund.processed`, `refund.failed` |
| Reconciliation | job every 5 min + `POST /admin/payments/reconcile` → `fetchOrderPayments` for stale orders |
| Mismatch | amount/order mismatch → not confirmed, admin notified, `422 PAYMENT_MISMATCH` |
| Missing credentials | `503 PAYMENT_NOT_CONFIGURED` (no fake success); `PAYMENT_PROVIDER=mock` is refused in production |
| Secrets | only via environment variables |

Dashboard setup for go-live: add the webhook URL `https://<api-host>/api/v1/payments/webhook`, a secret equal to `RAZORPAY_WEBHOOK_SECRET`, and the six events above; keep Razorpay’s **auto-capture** on (orders are created with `payment_capture: 1`).

## 2. Refunds

`Refund` rows are created in the same transaction as the cancellation (`idempotencyKey = refund:<bookingId>:<type>`, so a retry can never create or send two). `processRefund` claims the row (`pending|failed → processing`), calls `payments.refund` with a receipt key, then marks it `processed`, increments `Payment.refundedAmount`, moves the booking `refund_pending → refunded`, sets `paymentStatus` (`refunded` or `partially_refunded` when the platform fee is kept) and notifies the guest. A gateway failure leaves the booking `refund_pending` with `refundStatus: failed`, alerts admins, and is retried by the job (max 5) or by `POST /admin/refunds/:id/retry`. The `refund.processed` / `refund.failed` webhooks are handled idempotently. Admins can also issue a goodwill refund (`POST /admin/bookings/:id/refund`), capped at what was actually paid.

## 3. Commission

- Platform default (`Settings.commissionDefaultPercent`, 15 %) with optional per-vendor override (`Vendor.commission`), both editable only by admins with `finance.commission`; each change is audit-logged and affects **future bookings only**.
- Calculated at booking time and stored as `commissionSnapshot`; a `Commission` row is created when the booking is confirmed. Base = room charges after any **vendor-funded** discount (excludes taxes and platform fee).
- On cancellation the commission is reversed in proportion to the refund percentage (`reversed` / `partially_reversed`).

## 4. Vendor ledger and settlement

| Event | Ledger entry (append-only) |
|---|---|
| Booking confirmed | `booking_credit`: `pendingDelta +vendorNet` |
| Stay completed + settlement delay | `booking_release`: `pending −net`, `available +net` |
| Cancellation with refund % | `refund_reversal` (−net × %) from pending (or available if already released) + the retained remainder released to available |
| Payout requested | `payout_hold`: `available −amount` |
| Payout rejected / failed / cancelled | `payout_release`: `available +amount` |
| Payout paid | `payout_paid`: `paidDelta +amount` |

Balances = sums over entries (`GET /vendor/finance/summary`, `/transactions`, `/statement?format=csv`). Entries cannot be updated or deleted (hooks + unique `entryKey`).

## 5. Payouts (gateway-independent, admin-managed)

No automatic split settlement is assumed. Flow: vendor `POST /vendor/finance/payouts {amount}` → server checks (approved vendor, verified KYC, bank details on file, ≥ `minPayoutAmount`, amount ≤ ledger available balance) **under a per-vendor lock** → `requested` + hold entry → admin `approve` → admin transfers money outside the platform → admin `mark-paid {paymentReference (UTR), paymentMode}` → `paid`. Admin may `reject` (with reason) or `mark-failed`; the held amount returns to the vendor. Admins see decrypted bank details only through `GET /admin/vendors/:id/bank` (permission `vendors.view_bank`, audit-logged). Automated provider-side settlements can be added later behind the same ledger.

## 6. What is and is not verified

Verified by automated tests (mock gateway with the real signature scheme): signature checks, forged/mismatched payments, duplicate and concurrent webhooks, lost-webhook reconciliation, late payment (re-acquire and auto-refund), refund success/failure/retry, partial refunds, commission math, ledger, payouts.
**Not verified against real Razorpay** (no credentials in this environment): live order creation, real Checkout signatures, real webhook delivery and payload shapes, real refunds. Run the checklist in INSTALLATION_GUIDE.md §8 in Razorpay **test mode** before launch.
