# Final Folder Structure

The project keeps the existing client/server package boundary and groups role
screens and backend business logic by feature. Only directories with working
source files are represented below; no placeholder features or fake APIs were
added.

```text
HotelUpWala/
├── client/
│   ├── src/
│   │   ├── app/
│   │   │   ├── AppRoutes.jsx
│   │   │   ├── NotFoundPage.jsx
│   │   │   └── routes/ProtectedRoute.jsx
│   │   ├── assets/hotelupwala-logo.webp
│   │   ├── components/ui/              Shared UI, loading, and brand components
│   │   ├── customer/
│   │   │   ├── components/             Booking and customer-specific UI
│   │   │   ├── layouts/CustomerLayout.jsx
│   │   │   ├── pages/                  Individual customer pages
│   │   │   ├── routes/CustomerRoutes.jsx
│   │   │   └── utils/                  Customer formatting and payment helpers
│   │   ├── vendor/
│   │   │   ├── components/             Property, booking, and shared UI
│   │   │   ├── layouts/VendorLayout.jsx
│   │   │   ├── pages/                  Individual vendor pages
│   │   │   ├── routes/VendorRoutes.jsx
│   │   │   └── utils/                  Vendor form and booking helpers
│   │   ├── admin/
│   │   │   ├── components/             Admin gate, notifications, resources
│   │   │   ├── layouts/AdminLayout.jsx
│   │   │   ├── pages/                  Individual admin pages
│   │   │   ├── routes/AdminRoutes.jsx
│   │   │   └── utils/                  Admin management helpers
│   │   ├── context/                    Auth and socket contexts
│   │   ├── services/                   API client and domain API clients
│   │   ├── styles/
│   │   │   ├── customer/               Customer page styles
│   │   │   ├── vendor/layout.css
│   │   │   ├── admin/admin.css
│   │   │   ├── tokens.css
│   │   │   ├── global.css
│   │   │   ├── components.css
│   │   │   └── index.css               Ordered stylesheet imports
│   │   ├── utils/
│   │   ├── validations/
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── index.html
│   ├── package.json
│   ├── package-lock.json
│   └── vite.config.js
├── server/
│   ├── src/
│   │   ├── config/                     Environment, database, and providers
│   │   ├── constants/
│   │   ├── models/                     Shared Mongoose models
│   │   ├── modules/
│   │   │   ├── admin/
│   │   │   ├── audit/
│   │   │   ├── auth/
│   │   │   ├── bookings/
│   │   │   ├── coupons/
│   │   │   ├── customers/
│   │   │   ├── engagement/
│   │   │   ├── hotels/
│   │   │   ├── inventory/
│   │   │   ├── notifications/
│   │   │   ├── payments/
│   │   │   ├── payouts/
│   │   │   └── vendors/
│   │   ├── middlewares/                Shared HTTP middleware
│   │   ├── routes/index.js             Mounts feature-module routers
│   │   ├── services/                   Cross-module email, storage, settings
│   │   ├── validators/common.js        Shared request schemas
│   │   ├── utils/
│   │   ├── jobs/
│   │   ├── sockets/
│   │   ├── templates/
│   │   ├── seeds/
│   │   ├── app.js
│   │   └── server.js
│   ├── tests/                          Domain-grouped Vitest/Supertest suites
│   ├── scripts/
│   ├── uploads/                        Runtime-generated; excluded from source ZIP
│   ├── .env.example
│   └── package.json
├── docs/                               Architecture, setup, audit, and reports
├── legacy-static/                      Retained static reference website
├── .azure/                             Deployment planning artifacts
├── .gitignore
└── README.md
```

## Boundaries

- `client/src/app/AppRoutes.jsx` composes the role route definitions using one
  React Router route tree, so each role shares a single route matcher.
- `customer/`, `vendor/`, and `admin/` own their pages, layouts, routes, and
  feature-specific components.
- `server/src/modules/<feature>/` owns feature routes, controllers, services,
  and validators. Cross-feature infrastructure stays in `config/`, `models/`,
  `middlewares/`, `services/`, and `utils/`.
- The existing `client/` and `server/` packages remain independent. Empty
  `hooks/`, `features/`, or other requested example directories were not added
  because this codebase has no separate implementation requiring them.
