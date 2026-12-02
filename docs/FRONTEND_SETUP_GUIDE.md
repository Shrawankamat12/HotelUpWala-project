# HotelUpWala Frontend Setup

## Requirements

- Node.js and npm
- The HotelUpWala API running at `http://localhost:5000`
- MongoDB configured with a replica set for complete booking operations

## Configure

```bash
cd client
cp .env.example .env
npm install
npm run dev
```

The client defaults to `http://localhost:5000/api/v1`. Configure public Razorpay key ID only through `VITE_RAZORPAY_KEY_ID`; never place provider secrets in this environment file.

## Run

- Customer website and Admin Panel: `http://localhost:5173`
- Separate Vendor Portal: `http://localhost:5174/vendor/login`
- API: `http://localhost:5000/api/v1`
- Customer routes: `/`, `/hotels`, `/login`, `/register`, `/account`
- Admin routes: `/admin/login`, `/admin`
- Vendor routes on port 5174: `/vendor/login`, `/vendor/register`, `/vendor/dashboard`, `/vendor/hotels`, `/vendor/rooms`, `/vendor/bookings`, `/vendor/profile`

## Validation

```bash
npm run build
npm run build:vendor
npm run lint
npm test
```

Customer and Admin route definitions are composed by `src/app/AppRoutes.jsx`.
The separate Vendor Portal entry point is `vendor-portal/index.html` and its
routes are composed by `src/vendor/routes/VendorAppRoutes.jsx`. Both frontend
applications reuse the shared source, API services, auth, assets, and styles.

Run the API from `server/` using `npm run dev`. The backend development CORS
allow-list includes both local frontend ports; configure `CLIENT_URL` and
`VENDOR_CLIENT_URL` explicitly when using different origins.

## Separate Vercel deployments

Both Vercel projects use `client/` as their root directory so they share the
same package manifest and lockfile. Configure the customer project with build
command `npm run build` and output directory `dist`; configure the Vendor
Portal project with build command `npm run build:vendor` and output directory
`dist-vendor`. Keep the SPA rewrite in `client/vercel.json` enabled for both
projects so direct route access and refresh serve the correct `index.html`.

Set these Vercel build-time environment variables for both projects:

- `VITE_API_BASE_URL=https://hotelupwala-project-production.up.railway.app/api/v1`
- `VITE_CUSTOMER_PORTAL_URL=https://www.hotelupwala.com`
- `VITE_VENDOR_PORTAL_URL=https://www.upwalaextranet.com`

The source includes these production URL defaults; explicit Vercel values may
override them for staging or preview deployments. Attach each production
domain to its corresponding Vercel project; the Vendor Portal domain must not
be left on a parked DNS/hosting page.
