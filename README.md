# HotelUpWala

HotelUpWala is a multi-vendor hotel booking marketplace with separate customer,
vendor, and administration experiences.

## Project layout

```text
client/                       React + Vite application
  vendor-portal/              Separate Vite application entry for the Vendor Portal
  src/
    app/                      Application boundary, route composition, guards
    assets/                   Imported brand assets
    components/ui/            Shared presentation components
    customer/                 Customer pages, layout, routes, feature components
    vendor/                   Vendor pages, layout, routes, feature components
    admin/                    Admin pages, layout, routes, feature components
    context/                  Authentication and socket state
    services/                 API client and API service modules
    styles/                   Global, customer, vendor, and admin styles
    utils/                    Formatting and shared utilities
    validations/              Client-side form schemas
server/                       Express + MongoDB API
  src/
    config/                   Environment, database, logging, providers
    constants/                Domain roles and statuses
    models/                   Shared Mongoose models
    modules/                  Feature routes, controllers, services, validators
    middlewares/              Shared authentication, validation, upload, errors
    services/                  Cross-module services
    validators/                Shared request schemas
    utils/                     Shared backend utilities
    jobs/                      Scheduled work
    sockets/                   Socket.IO setup
    templates/                 Email templates
    routes/index.js            API route registry
    app.js / server.js         Express app and process entry point
  tests/                       Domain-grouped Vitest and Supertest coverage
docs/                          Setup, architecture, API and project reports
legacy-static/                 Original static reference site
.azure/                        Azure deployment planning artifacts
```

Client and server are separate npm packages with their own manifests and
lockfiles. Run package commands from the matching directory.

## Getting started

See the [installation guide](docs/INSTALLATION_GUIDE.md), [frontend setup](docs/FRONTEND_SETUP_GUIDE.md),
and [backend architecture](docs/BACKEND_ARCHITECTURE.md). API contracts and data
models are documented in [API documentation](docs/API_DOCUMENTATION.md) and
[database schema](docs/DATABASE_SCHEMA.md).

Client commands from `client/`:

```sh
npm install
npm run dev
npm run dev:vendor
npm run build
npm run build:vendor
npm run lint
npm test
```

The customer and admin frontend uses `http://localhost:5173`; the separate
Vendor Portal uses `http://localhost:5174/vendor/login`. Both share the same
backend at `http://localhost:5000` and its database.

Server commands from `server/`:

```sh
npm install
npm run dev
npm test
```

Backend tests require the configured MongoDB test service. Use each package's
`.env.example` as a reference; never commit `.env` files or credentials.

## Project reports

- [Final folder structure](docs/FINAL_FOLDER_STRUCTURE.md)
- [File refactor report](docs/FILE_REFACTOR_REPORT.md)
- [Project audit report](docs/PROJECT_AUDIT_REPORT.md)
- [Improvement progress](docs/IMPROVEMENT_PROGRESS.md)
