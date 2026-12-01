# HotelUpWala server

```bash
npm install
cp .env.example .env      # set MONGODB_URI (replica set), CLIENT_URL; PAYMENT_PROVIDER=mock + SMS_PROVIDER=console for local dev
npm run seed              # demo data (dev only)
npm run dev               # http://localhost:5000  (GET /health)
npm test                  # 109 tests against a real MongoDB replica set
npm run create-admin      # first real admin (ADMIN_EMAIL, ADMIN_NAME, ADMIN_MOBILE, ADMIN_PASSWORD env vars)
```
See ../docs for the full documentation.
