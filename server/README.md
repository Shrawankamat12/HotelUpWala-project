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

The production setup command uses only `PRODUCTION_MONGODB_URI`; it does not fall
back to `MONGODB_URI`. It requires `NODE_ENV=production`, explicit confirmation,
and a URI with an explicit database name that is not identified as test,
development, staging, or local. It creates an account only when no Super Admin
and no account with the requested email already exist. The existing User model's
save hook hashes the supplied password. Credentials and database URIs are never
printed.

1. In Railway, add these variables to the **production backend service**:
   `PRODUCTION_MONGODB_URI` (the verified production URI, marked secret),
   `SUPER_ADMIN_EMAIL`, and `SUPER_ADMIN_PASSWORD` (marked secret). Use a unique
   email and a strong password of 16-72 UTF-8 bytes containing letters and
   numbers. Do not put credentials in a command or commit them to a file.
2. From this `server/` directory, link the Railway CLI to the correct production
   project and backend service, then run:

   ```powershell
   railway run --service "<backend-service-name>" --environment production npm run setup:super-admin -- --confirm-production
   ```

   Railway injects the production variables into this one-off process. The
   command explicitly connects to `PRODUCTION_MONGODB_URI`, even if a different
   `MONGODB_URI` is present in the local environment.
3. Remove `SUPER_ADMIN_EMAIL` and `SUPER_ADMIN_PASSWORD` from the Railway
   service variables after successful setup. Keep or remove the production URI
   according to your service configuration.

If a Super Admin already exists or the email is already in use, the command
exits without modifying any account. Do not run `npm run seed` against production.

See ../docs for the full documentation.
