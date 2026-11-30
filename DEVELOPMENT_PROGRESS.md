# Development progress

## Phase 1 — analysis and planning
- Reviewed all existing routes, controllers, models, frontend scripts, inline scripts and utilities.
- Created IMPLEMENTATION_PLAN.md before changing application components.
- Existing verification: 32 JavaScript files and four inline blocks parsed; seven direct dependencies installed.
- Configuration missing: backend MongoDB URI and JWT secret; mobile API base URL.
- Known risks: public identity uploads, fixed seeded admin password, credentials in old deployment notes, no booking overlap control, non-transactional ride approvals, no refresh-token revocation.
- Next: initialize isolated Expo mobile application and design system.

## Implemented application

- Isolated Expo Router / TypeScript mobile app with customer, owner and administrator navigation, reusable UI, themes, onboarding and screen gallery.
- Connected authentication, rentals, booking document uploads, scheduled rides, requests, owner applications and administrator queues.
- Synthetic development preview is read-only and disabled in production. Payments, dispatch, payouts and other unconfigured provider flows remain visibly unavailable.
- Identity documents are served through authenticated routes, rather than public static uploads. Admin bootstrap is opt-in and uses environment credentials.

## Continuation — 25 November 2026

- Fixed booking approval/rejection to atomically accept only pending bookings. Repeated or competing reviews return 409; missing bookings return 404. This prevents rewriting completed/cancelled decisions and their revenue effects.
- Added 12 controller regression tests, including competing reviews, plus three mobile validation/navigation tests. These tests do not require or modify a database.
- Corrected the mobile JSX lint error. TypeScript passes, lint completes with zero errors and 21 existing warnings, and the production web export succeeds to `mobile/dist/`. No browser or physical-device interaction was verified.
- Added backend and mobile environment templates without credentials.

## Local setup

1. Copy `backend/.env.example` to `backend/.env`. Set your MongoDB URI and a strong JWT secret. Start MongoDB, then run `npm.cmd start` from the project root.
2. Copy `mobile/.env.example` to `mobile/.env`. Use `http://10.0.2.2:5000` for the Android emulator or your computer's LAN address for a physical device. Run `npm.cmd start` from `mobile/`.
3. Development previews are accessible through the screen gallery. Connected features require a running API and a real account.
4. To bootstrap an administrator, explicitly set `SEED_ADMIN=true` and the three admin credentials (password at least 12 characters), start the backend once, then disable seeding.
5. Checks: root `npm.cmd test`; mobile `npm.cmd test`, `npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd run export:web`. Native builds use the profiles in `mobile/eas.json` and require EAS configuration and signing credentials.

## Remaining work

Live account/database and physical-device validation still require configuration. Booking availability/overlap protection, transactional ride approvals, refresh-token revocation and provider-backed payments/dispatch remain unfinished. The atomic booking review change does not reserve a bike or prevent overlapping bookings.

## Server deployment preparation

- Added a multi-stage Docker release, Compose services, Caddy HTTPS configuration and persistent upload volume. The production mobile web build calls the API on the same origin and disables design preview.
- Added database readiness at `/api/health`, SPA deep-link routing, API JSON 404 responses and restricted production CORS. The legacy frontend remains the default outside the server release.
- Removed exposed credentials from the old deployment notes; those credentials still require rotation.
- Root checks: 13 tests pass, including HTTP deployment routing/readiness. Production Expo web export passes. Docker is unavailable locally, so container build and target-server validation are pending.
- Prepared `release/rbike-server-release.tar.gz`; instructions are in `deployment/README.md`. Server deployment awaits SSH hostname, username, domain and configured access. Nothing has been deployed remotely.

## Reference dashboard redesign
- Rebuilt customer, Partner and Admin home screens around the supplied green dashboard reference, with reusable header, service tiles, compact bike rows, metric cards and role-specific bottom navigation.
- Customer inventory and starting prices use available approved bikes from the API. Owner cards use rental records; admin statistics now include real ride and pending-owner counts. Empty data remains empty.
- Account roles remain server-authoritative; payments, subscriptions and bike taxi services remain labeled as unavailable.
- Backend tests (13) and mobile tests (3) pass; TypeScript passes. Local API readiness and web server both return HTTP 200.

- Production web export passes after the redesign. Browser automation reached the loading screen but subsequent page-load checks timed out; visual dashboard validation remains incomplete. Local development servers remain running at ports 8081 and 5000.

## Database integration completion
- Bike submissions now persist extended details (brand/year/odometer/description/fuel/transmission), rental policies and pickup metadata; customer bike detail screens display them.
- Server validates positive rental prices and HTTPS listing images. Registration validates normalized email, phone, password and explicit terms acceptance.
- Fixed direct registration mode being blocked by an invisible sign-in identifier field.
- Explicit MongoDB integration check passed: registration/login, owner application/review, listing persistence, pending visibility and public approval. Test-created records were removed. Run with node --test backend/tests/database-flow.integration.js while the local API is running.
- Standard backend tests (13), mobile tests (3) and TypeScript pass. No real customer data was seeded or replaced.

- Customer dashboard now visually verified in Edge at 390px width. Lint completes with zero errors (20 existing warnings). Screenshot: mobile/dashboard-preview.png.

## Remaining marketplace flows � 29 November 2026
- Replaced the Partner placeholder with owner applications, owned inventory, availability controls, rental requests, and administrator owner reviews.
- Added web account settings, profile persistence, pending unpaid cancellation, and Razorpay checkout/verification using the existing payment backend. Dashboard and admin pages link to the new flows.
- Added authenticated bike-photo upload with image signature/type validation and a 5 MB limit. Only bike photos are publicly served; identity uploads remain private. Web and mobile listing forms support uploads.
- Mobile now supports profile editing, pending cancellation, owner availability changes and server-hosted bike photos.
- Removed the old scratch helper's hardcoded administrator password; bootstrap uses explicit environment credentials.
- Verified 22 backend tests, 5 mobile tests, MongoDB ownership/cancellation/photo integration, and browser profile save/Partner navigation. Provider payment execution requires configured Razorpay credentials and webhook; no charge was made.
- Cancellation of approved/paid bookings requires an agreed refund workflow and remains unavailable. Automated vehicle verification, instant taxi dispatch and production hosting configuration remain separate scope.

## Memberships and deployment preparation - 30 November 2026
- Added monthly/yearly rider publishing allowances and passenger booking discounts, editable plans, verified Razorpay membership checkout and web/mobile membership screens.
- Verified 25 backend unit tests, isolated membership integration, browser flows, mobile TypeScript and web export. Real gateway credentials are still required for provider payment testing.
- Included the root dependency lock file for reproducible Docker builds. Render deployment requires a hosted MongoDB connection and external upload storage for durable uploads on the free plan.
