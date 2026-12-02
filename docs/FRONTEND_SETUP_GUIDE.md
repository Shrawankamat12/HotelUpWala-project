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
