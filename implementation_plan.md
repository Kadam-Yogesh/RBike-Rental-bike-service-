# RBiKe mobile implementation plan

## Scope and interpretation
The supplied brief ends with a request to create all mobile UI designs. Deliver a runnable Expo / React Native / TypeScript application, a reusable green design system, and navigable customer, owner/captain, and administrator experiences. Connect existing supported APIs. Clearly distinguish a synthetic, read-only design preview from a connected account. Do not imply that unimplemented provider services work.

## Existing foundation
- Express 5 / Mongoose 9 REST backend, five models, JWT/bcrypt authentication.
- Static HTML web frontend remains supported.
- Existing APIs support rentals, listing submissions, scheduled ride requests and administrator approvals.
- Missing: owner approval lifecycle, refresh tokens, private verification storage, transactional availability, payments, subscriptions, dispatch, notifications, support records.
- No .env, database configuration, or mobile application exists. No destructive migration or database operation is authorized or needed.

## Delivery sequence
1. Record architecture, current limitations and screen inventory before implementation.
2. Initialize an isolated `mobile/` Expo application with Router, TypeScript, theme tokens, reusable controls and secure session storage.
3. Implement onboarding/authentication and three dashboards; make account roles server-authoritative. Add only backward-compatible read/application APIs needed for owner screens.
4. Implement rentals, details, booking/document submission, bookings, scheduled rides and approvals against existing APIs.
5. Complete owner registration steps, verification review designs, instant ride/trip designs, subscriptions/payment designs, earnings, notifications, safety, support and settings. Disable unsupported writes with visible explanations.
6. Provide a screen gallery and explicitly labeled read-only preview using synthetic data. Include light/dark modes, validation, loading/empty/error states and adaptive layouts.
7. Run TypeScript, lint, API tests and Expo web export; inspect rendered layouts if browser tooling is available. Document configuration, native build instructions, phase results and remaining backend work.

## Constraints
- Preserve existing records and legacy routes. No automatic migrations or seeding.
- Never enable payments, dispatch, paid transportation, push or SMS without configured services.
- No administrator self-selection; preview personas must never grant backend permissions.
- No identity document fixtures or secrets in new source files.
- Existing backend security findings remain production blockers unless explicitly fixed and tested here.

## Completion criteria
All design modules can be reached from navigation or the screen gallery. Supported integrations make real API requests, unsupported flows cannot report fake success, production preview access is disabled, and documented checks pass.
