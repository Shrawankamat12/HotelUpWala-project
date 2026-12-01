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

- Frontend: `http://localhost:5173`
- API: `http://localhost:5000/api/v1`
- Customer routes: `/`, `/hotels`, `/login`, `/register`, `/account`
- Vendor routes: `/vendor/login`, `/vendor`
- Admin routes: `/admin/login`, `/admin`

## Validation

```bash
npm run build
npm run lint
npm test
```

Customer, vendor, and admin route definitions live under their respective
`src/<role>/routes/` directories and are composed by `src/app/AppRoutes.jsx`.
The shared HotelUpWala logo asset is imported from `src/assets/`.
