# HotelUpWala Business Logic Audit

**Audit date:** 2026-12-09  
**Repository:** `hotelupwala/`  
**Audit mode:** Evidence-based baseline followed by one scoped correction

## Executive summary

The repository contains separate React/Vite customer, vendor, and admin experiences in `client/` and an Express/Mongoose API in `server/`. The backend exposes database-backed catalogue, booking, payment, vendor, admin, finance, and content modules. Its source includes server-side pricing, inventory holds, role guards, payment signature checks, webhook idempotency, and vendor-scoped lookups.

The frontend is in a healthy build/test state in this environment. This audit cannot claim that the full business workflows work in production: the backend integration suite did not finish within the 180-second run window, and real MongoDB data, payment credentials, email/SMS delivery, file storage, and a shared running browser session were not available for end-to-end verification.

One concrete search defect was identified before changes: date-filtered hotel search did not apply the child-capacity rule that booking quotes and room detail use. The search predicate has now been aligned with the shared room-capacity rule and a regression test has been added. The test could not reach its assertions because the local MongoDB instance has insufficient free disk space.

## Scope inspected

- Frontend package manifests, source module layout, API client/service layer, homepage dynamic-data rendering, and existing client tests.
- Backend package manifest, Express middleware and route registry, environment validation, public hotel/search and homepage services, booking and payment services/controllers, admin property and operations handlers, vendor profile and booking routes, model inventory, and related integration tests.
- Existing project/API/schema/audit documentation and the development-only seed safeguards.
- Existing working-tree changes were present before this audit. They were not reverted or altered.

The audit did not inspect production `.env` files or access an external payment, messaging, storage, or database account.

## Module status

| Module / workflow | Status | Evidence and limitation |
|---|---|---|
| Customer frontend routes and service layer | PARTIALLY WORKING | The UI uses shared API clients and feature service modules. Frontend tests pass; live API behavior is unverified. |
| Customer registration, login, OTP, password reset, sessions | PARTIALLY WORKING | API implementation includes audience-specific auth, verification, lockout, hashed reset tokens, and refresh sessions. Email/SMS delivery and database-backed flows were not verified. |
| Homepage, CMS, destinations, counts, offers | PARTIALLY WORKING | Public home response reads published content and live public-property counts; customer homepage consumes that response. Admin edits reflecting on a running customer site were not E2E-tested. |
| Hotel search, details, calendar, availability | PARTIALLY WORKING | Database query and inventory logic exist. HUW-001 is corrected in source and has a regression test; its database-backed execution remains blocked. |
| Booking, pricing, coupons, inventory, cancellation | PARTIALLY WORKING | Server-side quote calculation, room holds, idempotency, state transitions, and cancellation services exist with integration tests. Runtime execution against MongoDB was not verified. |
| Payment, webhook, refund | PARTIALLY WORKING | Gateway-backed order creation, signature checks, webhook event records, payment lookup, and refund services exist. Real Razorpay credentials/webhooks and end-to-end financial settlement were unavailable. |
| Vendor onboarding, property/room/inventory management | PARTIALLY WORKING | Vendor routes and ownership guards exist; KYC data is encrypted/masked and documents are private. Actual uploads and database workflows were not verified. |
| Vendor bookings and earnings | PARTIALLY WORKING | Vendor booking and finance endpoints are mounted behind vendor/approved-vendor guards. Cross-vendor runtime checks could not be executed. |
| Admin dashboard, property/vendor/customer/booking controls | PARTIALLY WORKING | Admin route groups, permission guards, status transitions, audit logging, and database aggregations exist. Admin actions were not live-tested. |
| MongoDB schemas and consistency | NOT VERIFIED | 32 models are documented and source is present; live indexes, replica-set transactions, production records, and referential consistency were not checked. |
| Security and authorization | PARTIALLY WORKING | Source demonstrates authentication, role/permission guards, strict request validation, input sanitization, rate limits, private KYC handling, and payment verification. No complete runtime security verification was possible. |
| Customer frontend tests | WORKING – TESTED | 12 files, 40 tests passed. |
| Customer/vendor production builds | WORKING – TESTED | Both Vite builds passed; each emits a minified JavaScript chunk over 1 MB and a chunk-size warning. |
| Frontend lint | PARTIALLY WORKING | No lint errors; 19 warnings remain, primarily unused icon parameters and React Fast Refresh export warnings. |
| Backend integration tests | NOT VERIFIED | The suite started but remained active beyond 180 seconds; it was stopped. No passing backend result is claimed. |

## Findings

### HUW-001 — Date-filtered hotel search could include rooms that reject the requested children

- **Severity:** Medium; search correctness / booking funnel.
- **Status:** Corrected in source; regression test added but NOT VERIFIED in MongoDB.
- **Evidence:** `roomFits()` checks `maxChildren * rooms >= children`, while the date-filtered aggregation in `searchHotels()` checks only `maxAdults` and `maxGuests`.
- **Root cause:** The search eligibility predicate is not equivalent to the shared room-capacity rule.
- **Impact:** A hotel may appear available for a party with children even though its only available room type disallows that number of children; details/quote can then reject the same selection.
- **Correction:** Added the `maxChildren * rooms >= children` condition to the search aggregation and added a test that searches for a child in a room with `maxChildren: 0`.
- **Verification blocker:** The targeted integration test failed during database setup, before running assertions: MongoDB reports 63,930,368 bytes free, below its 524,288,000-byte minimum for index creation. No data or files were deleted to work around this environment constraint.

### HUW-002 — End-to-end backend behavior remains unproven in this run

- **Severity:** Validation blocker, not evidence of a product defect.
- **Status:** Not verified.
- **Evidence:** Default backend suite did not complete within 180 seconds. The focused hotel suite with the configured replica-set URI failed with `ReplicaSetNoPrimary`; test mode pointed at the local standalone MongoDB then failed during index creation because available disk space was below MongoDB's minimum. TCP availability alone did not establish that the database was usable for test writes.
- **Root cause:** No completed test run or deployment-level credentials/evidence were available.
- **Impact:** No business workflow is classified as fully verified solely because implementation code or test cases exist.
- **Next verification:** Run the backend suite against its intended replica-set test database; separately execute authenticated workflows with approved test credentials and sandbox gateway configuration.

### HUW-003 — Release builds have a large JavaScript chunk

- **Severity:** Low; performance concern.
- **Status:** Confirmed in both builds.
- **Evidence:** Customer bundle is approximately 1.06 MB minified and vendor bundle approximately 1.15 MB minified; Vite reports a chunk-size warning.
- **Root cause:** Current route bundles are not sufficiently split.
- **Impact:** May increase first-load transfer and parse time, particularly on mobile connections. No user-visible runtime failure was observed.

### HUW-004 — Seeded legal CMS copy is explicitly placeholder/demo content

- **Severity:** Release-readiness risk.
- **Status:** Confirmed in seed source; production publication status not verified.
- **Evidence:** Seed content labels privacy, terms, and cancellation pages as needing counsel-approved copy. The seed runner refuses to run in production, and pages are marked demo content.
- **Root cause:** Production CMS content must be supplied separately; the development seed is not production-ready legal content.
- **Impact:** Confirm that the production database has approved text and that demo copy is not published before launch.

## Security and business-logic controls observed in source

- API-level role and permission guards are applied to customer, vendor, approved-vendor, and admin route groups.
- Customer booking reads are scoped to the authenticated customer; vendor controllers/routes use vendor-specific middleware and ownership-aware services.
- Booking totals are computed from server inventory/pricing; client-supplied prices are rejected by strict validation.
- Payment verification checks the gateway signature and fetches the gateway payment record before confirmation; webhook requests use the raw request body for HMAC verification.
- Upload handling, encrypted vendor bank/PAN fields, masked vendor responses, and private KYC-document storage are implemented.
- Demo seeds and mock payment mode are explicitly prevented in production by environment/startup checks.

These are source observations, not proof of deployed configuration or runtime security.

## Validation results

- `client`: `npm test -- --reporter=dot` — **12 test files passed; 40 tests passed**.
- `client`: `npm run lint` — **0 errors; 19 warnings**.
- `client`: `npm run build` — **passed**, with a chunk-size warning.
- `client`: `npm run build:vendor` — **passed**, with a chunk-size warning.
- `server`: full `npm test -- --reporter=dot` — **not verified**; still running after 180 seconds and stopped.
- `server`: focused `tests/hotels/hotels.test.js` — **blocked before assertions** by replica-set unavailability; standalone mode was blocked by MongoDB's 500 MB minimum free-space requirement for index creation.
- `server`: changed service and test files should still receive syntax validation; the regression behavior is not claimed as runtime-tested.
- No live browser, production API, payment, email/SMS, upload-storage, or production database workflow was tested.

## Production deployment checklist

- Configure production MongoDB URI and verify replica-set/transaction requirements, indexes, backups, and monitoring.
- Configure strong, unique JWT, cookie, and encryption secrets outside source control; verify rotation and recovery procedures.
- Configure live Razorpay keys and webhook secret in the deployment secret store; confirm HTTPS webhook routing and sandbox-to-live transition.
- Configure production email and SMS providers and verify delivery, OTP expiry, and account recovery.
- Configure Cloudinary/private document storage and validate file-type/size limits and access controls.
- Ensure approved privacy, terms, cancellation, contact, and homepage CMS content exists in production; do not rely on demo seeds.
- Run backend integration tests and authenticated booking/payment/refund/vendor/admin workflows against isolated staging data before release.
- Confirm production frontend origins/CORS, public API URL, TLS, rate limits, logs, alerts, and payment reconciliation jobs.
- Do not reset or reseed a production database.

## Post-baseline correction and files changed

The requested baseline audit was recorded before the application correction. The only application files changed in response to finding HUW-001 are:

- `server/src/modules/hotels/services/hotel.service.js`
- `server/tests/hotels/hotels.test.js`

This report is also a requested deliverable. The worktree contained unrelated/pre-existing uncommitted changes before the audit; they were preserved.
