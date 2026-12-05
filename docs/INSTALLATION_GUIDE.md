# HotelUpWala — Installation & Run Guide

## 1. Prerequisites

- **Node.js ≥ 20** (developed on 22) and npm
- **MongoDB 6+ as a replica set** (required for transactions; MongoDB Atlas works out of the box). A plain standalone `mongod` also works for development — the code falls back to compensating rollbacks — but **production must use a replica set**.

Single-node local replica set (once):

```bash
mongod --dbpath ~/mongo-data --replSet rs0 --bind_ip 127.0.0.1 --port 27017 &
mongosh --eval 'rs.initiate({_id:"rs0",members:[{_id:0,host:"127.0.0.1:27017"}]})'
```

## 2. Install

```bash
cd server
npm install
cp .env.example .env        # then edit .env (see §3)
```

## 3. Configure `.env`

Minimum for local development:

```ini
NODE_ENV=development
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/hotelupwala?replicaSet=rs0
CLIENT_URL=http://localhost:5173          # comma-separated CORS allow-list
PAYMENT_PROVIDER=mock                      # development/test only
SMS_ENABLED=true                            # defaults to true; set false to temporarily disable phone OTP
SMS_PROVIDER=console                       # OTPs are printed in the server log
EMAIL_HOST=                                 # optional locally; required for production email verification
```
Generate secrets (required in production, ephemeral random values are used in development):

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"   # JWT_ACCESS_SECRET, JWT_REFRESH_SECRET, COOKIE_SECRET
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"   # ENCRYPTION_KEY (64 hex chars, encrypts bank/PAN)
```
Full variable list: `.env.example` (PORT, NODE_ENV, MONGODB_URI, CLIENT_URL, JWT_*, ACCESS/REFRESH_TOKEN_EXPIRY, COOKIE_SECRET, ENCRYPTION_KEY, CLOUDINARY_*, PAYMENT_PROVIDER, RAZORPAY_*, EMAIL_*, SMS_ENABLED, SMS_PROVIDER, MSG91_*, ENABLE_JOBS, LOG_LEVEL). Never commit `.env`.

## 4. Seed demo data and create the first admin

```bash
npm run seed            # development/demo data from the static site (refuses to run in production)
npm run seed:reset      # drops the database first
npm run seed -- --all-pending     # nothing publicly visible until approved
```
Demo accounts (development only; password `Demo@12345`, or set `SEED_DEMO_PASSWORD`): `admin@demo.hotelupwala.test`, `customer@demo.hotelupwala.test`, `vendor1…vendor6@demo.hotelupwala.test`.

Real admin (the only way to create the first admin; works in production):

```bash
ADMIN_EMAIL=you@company.com ADMIN_NAME="Your Name" ADMIN_MOBILE=9876543210 ADMIN_PASSWORD='at-least-12-chars-1' npm run create-admin
```

## 5. Run

```bash
npm run dev      # node --watch
npm start        # production-style
curl localhost:5000/health        # {"status":"ok","db":"connected",…}
```
Background jobs start with the server (`ENABLE_JOBS=true`). Socket.IO runs on the same port.

## 6. Tests

```bash
npm test                                   # 109 tests, 11 files, real MongoDB (replica set), mock gateway
npx vitest run tests/bookings              # one area
TEST_STANDALONE=1 TEST_MONGODB_BASE=mongodb://127.0.0.1:27018 npm test   # run against a standalone mongod (compensation paths)
```
Each test file creates and drops its own throw-away database (`hw_test_*`); nothing in your dev database is touched. Real third-party services are never called in tests.

## 7. Production checklist

1. MongoDB Atlas / replica set; IP allow-list; backups.
2. All secrets set (server refuses to start otherwise); `NODE_ENV=production`; behind HTTPS (cookies are `Secure`; `trust proxy` is enabled).
3. `PAYMENT_PROVIDER=razorpay` with live keys; working SMTP configured for email verification; Cloudinary configured (local uploads are disabled in production). For SMS, set `SMS_ENABLED=false` to keep phone OTP unavailable, or set `SMS_ENABLED=true`, `SMS_PROVIDER=msg91`, `MSG91_AUTH_KEY`, and `MSG91_TEMPLATE_ID`.
4. `CLIENT_URL` = exact frontend origins.
5. Do **not** run the seed. Create the admin with `create-admin`, then set commission, platform fee, tax slabs and policies in `PATCH /admin/settings` (the shipped tax values are placeholders), and replace the placeholder legal CMS pages (`isDemoContent`).
6. Multiple instances: add a shared rate-limit store and the Socket.IO Redis adapter.

## 8. Real-provider test checklist (not executed here — needs your credentials)

- [ ] Razorpay **test mode**: `POST /bookings` returns a real `order_…`; pay with a test card; `/payments/verify` confirms; webhook (use a tunnel such as ngrok) delivers `payment.captured`; cancel → refund appears in the Razorpay dashboard and `refund.processed` arrives.
- [ ] MSG91: register with a real mobile; OTP SMS arrives (DLT template required in India).
- [ ] SMTP: OTP e-mail, booking confirmation, password reset link.
- [ ] Cloudinary: hotel/room images and KYC documents upload; KYC documents are only reachable via the admin signed URL.
