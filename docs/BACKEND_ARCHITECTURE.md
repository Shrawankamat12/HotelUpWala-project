# HotelUpWala — Backend Architecture

Node.js (ES modules) · Express 5 · MongoDB + Mongoose 9 · Zod 4 · JWT · bcryptjs · Multer · Cloudinary · Nodemailer · MSG91 · Razorpay · Socket.IO · node-cron · Vitest + Supertest.

## 1. Layout

```
server/
  src/
    config/        env (Zod-validated, fails fast), db (+runInTransaction), logger, cloudinary
    constants/     roles, statuses, permissions, BOOKING_TRANSITIONS, cancellation presets
    models/        shared Mongoose models (+ index.js)
    modules/       feature-owned routes, controllers, services, and validators
      auth/        authentication and session lifecycle
      customers/   customer account operations
      vendors/     vendor profile and operations
      hotels/      public and vendor hotel operations
      inventory/   room availability and inventory
      bookings/    booking, cancellation, pricing
      payments/    payment providers and refunds
      payouts/     ledger and vendor payout flows
      admin/       administrative operations and content
      coupons/ engagement/ notifications/ audit/
    middlewares/   shared auth, validation, sanitization, rate limits, uploads, errors
    validators/    shared schemas used across feature modules
    services/      cross-module email, SMS, storage, settings, serializers
    routes/index.js feature-router registry mounted under /api/v1
    jobs/          node-cron schedules (idempotent job bodies)
    sockets/       Socket.IO server (JWT handshake, rooms)
    seeds/         seed.config.js, data/catalog.js (from static data.js), index.js (seed), createAdmin.js
    templates/     HTML e-mail templates (all dynamic values escaped)
    utils/         ApiError, asyncHandler, crypto (AES-GCM, HMAC, OTP), dates (IST-aware), money, csv, sanitizeHtml, phone, pagination, slug, policy
    app.js / server.js
  tests/           auth · customer · vendor · admin · hotels · inventory · bookings · payments · helpers
```

Request path: `route → validate (Zod) → authenticate → authorize / requirePermission / loadVendor → controller → service → model`. Controllers read only `req.valid.*` (Zod output).

## 2. Three audiences, one API

| Audience | Login | Guard | Data scope |
|---|---|---|---|
| Customer | `/auth/login` | `authenticate + authorize('customer')` | own bookings, wishlist, tickets… (`customerId` from token) |
| Vendor | `/vendor/auth/login` | `vendorGuard` / `approvedVendorGuard` | `req.vendor` is loaded **from the token’s user**; every query filters by `vendorId: req.vendor._id`. A vendorId in a request is rejected by the schema. Foreign resources return 404. |
| Admin | `/admin/auth/login` | `adminGuard('<permission>')` | 23 granular permissions; super admin bypasses; there is **no** admin signup — admins are created by `npm run create-admin` or by another admin with `admins.manage` (no privilege escalation, cannot edit self) |

## 3. Security controls (all exercised by tests)

- **Passwords** bcrypt (cost 12; 4 in tests), 8–72 chars with letter+digit (admins 12+); generic login errors and constant-time dummy compare for unknown accounts; 5 failures → 15-minute lock.
- **JWT** access (15 min) carries `role`, `tokenVersion`, session id; every request re-loads the user (status check) and verifies the session is not revoked. **Refresh** tokens: JWT signed with a separate secret, stored as SHA-256 hash, rotated on each use, family revocation on re-use, HttpOnly + SameSite=Strict + Secure (production) cookies scoped per audience.
- **OTP** CSPRNG 6 digits, HMAC-hashed, 10-min expiry, 5 attempts, one-time use, 30-s resend cooldown, 5 per hour; OTPs are never in API responses. Registration persists the account without sending a code; the account-verification page requests one. `SMS_ENABLED=false` disables mobile OTP without weakening email verification.
- **Vendor verification** is checked on protected vendor routes as well as login; unverified vendor tokens cannot access the vendor portal, and approval/moderation checks remain separate.
- **Password reset** random 256-bit token (hash stored), 30 min, single use, older links invalidated, same response for unknown e-mails, revokes all sessions.
- **Helmet**, **CORS allow-list** (`CLIENT_URL`), body limit 1 MB, **rate limiting**, **NoSQL-injection defence** (`$`/dotted keys stripped from bodies/params; Zod drops unknown keys and rejects non-string values; filters built only from validated primitives), regex input escaped.
- **Uploads**: type allow-list + **magic-byte verification** (never trust Content-Type), size limits (5 MB images, 8 MB documents), KYC files stored privately (Cloudinary `authenticated` type or non-served local folder) and delivered only via an audited admin endpoint with short-lived signed access.
- **Object-level authorisation** everywhere (see §2), **no sensitive data in responses** (hashes, KYC URLs, bank/PAN ciphertext, other users’ contact data, vendor commission to guests, raw gateway payloads).
- **Audit trail**: append-only `AuditLog` for admin/vendor-sensitive actions (approvals, KYC/bank views, commission, settings, payouts, refunds, report exports, role changes…).
- **Production guards**: server refuses to start without strong secrets or with `PAYMENT_PROVIDER=mock`. When `SMS_ENABLED=true`, production requires `SMS_PROVIDER=msg91` and MSG91 credentials; when SMS is disabled, phone OTP send/verification is unavailable. The seed script refuses to run.
- **CMS HTML** is passed through an allow-list sanitiser; **CSV exports** neutralise spreadsheet formulas; **e-mail templates** escape all values.

## 4. Concurrency & consistency strategy

1. **Atomic conditional updates** for every inventory change (capacity check lives in the update filter).
2. **MongoDB transactions** (`runInTransaction`) wrap multi-document operations (hold + booking + coupon; confirm; cancel + ledger + refund record) when the server is a replica set / Atlas (auto-detected at startup).
3. **Compare-and-set state transitions** (`transition()`): the status change is a conditional `findOneAndUpdate` on the *expected current status*; exactly one of several racing requests wins (verify endpoint vs webhook vs reconciliation).
4. **Idempotency**: unique keys for booking requests, gateway orders/payments, webhook events, refunds, ledger entries, coupon redemptions.
5. **Standalone fallback**: on a non-replica MongoDB the same code runs without transactions using compensating rollbacks (verified: the booking/inventory/payment suites also pass on a standalone `mongod`). **Production must use a replica set/Atlas** — compensation cannot cover a process crash mid-operation.
6. **Per-vendor lock** serialises payout requests so concurrent requests cannot overdraw a balance.

## 5. Background jobs (`ENABLE_JOBS=true`, node-cron, safe on multiple instances)

| Job | Schedule | Action |
|---|---|---|
| expire-holds | every minute | unpaid bookings past `holdExpiresAt` → `expired`, release rooms + coupon |
| reconcile-payments | every 5 min | ask the gateway about stale unpaid orders; confirm any that were paid (lost webhooks) |
| retry-refunds | every 10 min | retry pending/failed refunds (max 5 attempts) |
| auto-complete | hourly | confirmed stays past check-out → `completed` |
| release-settlements | hourly | completed bookings older than the settlement delay → vendor funds become available |
| extend-inventory | daily 02:10 | keep every room’s calendar filled to the horizon (365 days) |

## 6. Provider abstraction

- **Payments**: `modules/payments/providers/` — `razorpay.js` (official SDK; local HMAC verification) and `mock.js` (dev/test only). Selected by `PAYMENT_PROVIDER`. Without credentials the Razorpay provider returns `503 PAYMENT_NOT_CONFIGURED` — it never fakes success.
- **SMS**: `msg91` (HTTP API) or `console` (dev/test; captured in an outbox).
- **E-mail**: Nodemailer SMTP; production verification requires working `EMAIL_HOST` configuration. Without it, verification returns `503 EMAIL_DELIVERY_UNAVAILABLE`; OTP content is not logged or captured in production.
- **Files**: Cloudinary when configured, otherwise local `uploads/` (non-production only).

## 7. Scaling notes / known architectural limits

- Rate limiter and the 15-s settings cache are per process; Socket.IO is single-node (add `@socket.io/redis-adapter` and a shared rate-limit store when running several instances).
- Dated search aggregates availability for up to 1,000 candidate hotels and sorts/paginates in memory; name search is an escaped regex. For large catalogues move to Atlas Search / a dedicated index.
- Rate plans are modelled as room-level `mealPlan` plus a cancellation-policy override per room; separate rate-plan documents are not implemented.
