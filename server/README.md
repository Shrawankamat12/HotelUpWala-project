# HotelUpWala server

```bash
npm install
cp .env.example .env      # set MONGODB_URI (replica set), CLIENT_URL; PAYMENT_PROVIDER=mock + SMS_PROVIDER=console for local dev
npm run seed              # demo data (dev only)
npm run dev               # http://localhost:5000  (GET /health)
npm test                  # 109 tests against a real MongoDB replica set
npm run create-admin      # local/non-production admin (ADMIN_EMAIL, ADMIN_NAME, ADMIN_MOBILE, ADMIN_PASSWORD env vars)
```

## First production Super Admin

The production setup command creates an account only when no Super Admin and no
account with the requested email already exist. It refuses to run outside
`NODE_ENV=production`, requires explicit confirmation, and never logs credentials.
The existing User model's save hook hashes the supplied password.

1. In Railway, add `SUPER_ADMIN_EMAIL` and `SUPER_ADMIN_PASSWORD` to the
   **production backend service** variables. Use a unique email and a strong
   password of 16-72 UTF-8 bytes containing letters and numbers. Do not put the
   password in a command or commit it to a file.
2. From this `server/` directory, link the Railway CLI to the correct production
   project and backend service, then run:

   ```powershell
   railway run --service "<backend-service-name>" --environment production npm run setup:super-admin -- --confirm-production
   ```

   Railway injects that backend service's production variables, including
   `MONGODB_URI`; the command does not use the local `.env` database when those
   production variables are available.
3. Remove `SUPER_ADMIN_EMAIL` and `SUPER_ADMIN_PASSWORD` from the Railway
   service variables after successful setup.

If a Super Admin already exists or the email is already in use, the command
exits without modifying any account. Do not run `npm run seed` against production.

See ../docs for the full documentation.
