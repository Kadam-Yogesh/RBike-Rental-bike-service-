# RBike — Rent, Ride, Share

RBike is a role-based bike rental and ride-sharing platform with Rider, Partner and Admin portals. The repository contains the existing Express/MongoDB backend and static frontend pages; the current workflow preserves the existing MongoDB collections and field names.

## Stack and layout

- Node.js, Express, Mongoose, JWT and bcryptjs in [backend/](backend/).
- Static portal pages and shared browser logic in [frontend/](frontend/).
- `index.html` is the common entry point. `auth.html` handles role-selected login/register, while `dashboard.html`, `partner.html` and `admin.html` are protected portals.
- [backend/seeder.js](backend/seeder.js) is opt-in and uses insert-only/idempotent writes. It never clears collections.

## Run locally

1. Install dependencies: `npm install`.
2. Copy `backend/.env.example` to `backend/.env` and set `MONGO_URI` plus a long random `JWT_SECRET`.
3. Start the server with `npm run dev` (or `npm start` for a normal process).
4. Open `http://localhost:5000`, not a `file://` URL, so the frontend can call the API and use the server-side role guard.

To create the first administrator, set `SEED_ADMIN=true`, `ADMIN_EMAIL`, `ADMIN_PHONE` and an `ADMIN_PASSWORD` of at least 12 characters, then start the server once. The seeder only creates an admin when no admin exists; set it back to `false` afterward.

For showcase data, set `SEED_DEMO=true` and start the server. This adds one Rider, two approved Partners and six approved bikes, plus representative booking, ride, subscription, payment and audit data. Demo accounts use the password `RbikeDemo#2026`:

- Rider: `rider@rbike.demo`
- Partners: `partner@rbike.demo`, `partner2@rbike.demo`

Change or remove demo credentials before using a shared environment.

## Render deployment

Use these Render service settings:

- Build command: `npm install`
- Start command: `npm start`
- Add `MONGO_URI`, `JWT_SECRET`, `PORT` and `SERVE_MOBILE_WEB=true` as environment variables.
- Set `CORS_ORIGINS` to the comma-separated frontend origin(s) when the frontend is hosted separately.
- For Razorpay test checkout, set `PAYMENT_PROVIDER=RAZORPAY`, the test `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` in the Render service environment. Enable automatic capture and set `RAZORPAY_WEBHOOK_SECRET` to the signing secret configured for `https://<your-render-host>/api/payments/webhook`. See the [Razorpay setup guide](backend/deployment/payment-maps-setup.md) for the event list.
- Keep Razorpay and Google Routes secrets server-side. Never commit `.env` files.
- `SEED_ADMIN=true` and `SEED_DEMO=true` are safe only for intentional first bootstrapping; turn them off afterward. Both paths are non-destructive.

## Verification checklist

Run `npm test` for the automated checks. For a full manual smoke test:

1. Register and log in as a Rider, Partner and the seeded Admin; confirm each redirects to its own portal.
2. Try a wrong-role portal URL and confirm it redirects to the correct portal or login.
3. As a Rider, browse bikes, enter pickup/drop-off details, choose duration and submit a booking.
4. As a Partner, submit/verify the partner flow, add a bike after approval, and accept or reject a booking.
5. As Admin, review stats, users, bookings, partner applications and bike submissions; approve the relevant records.
6. Log out from every portal and confirm the protected page cannot be restored through the back button.

The current seed and application changes do not delete existing records or rename database fields. Any future schema migration or data deletion should be reviewed separately before execution.
