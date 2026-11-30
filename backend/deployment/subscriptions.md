# Membership implementation and setup

The website's `subscriptions.html` and the mobile Memberships screen use the same backend. Administrators can edit the four plans from the website's Memberships page or the mobile Membership configuration screen. The default catalogue is created on first use; subsequent requests never overwrite administrator changes.

| Plan | Prepaid price | Benefits for the whole term |
| --- | ---: | --- |
| Rider monthly | INR 299 | Publish 30 rides |
| Rider yearly | INR 2999 | Publish 360 rides |
| Passenger monthly | INR 199 | 10% off new bookings and shared ride requests |
| Passenger yearly | INR 1999 | 15% off new bookings and shared ride requests |

Prices are starting configuration values and can be edited before gateway activation. Publishing means listing the ride in the existing public marketplace; it does not include off-platform advertisements. Rider publication retains the existing approved-rental requirement.

Terms last one calendar month or year from payment, clamping dates such as January 31 to the last day of February. Credits cover the entire term, do not reset monthly on yearly plans, and expire with the membership. One rider and one passenger membership can coexist. An active membership cannot be replaced or renewed until expiry. Renewal is a new prepaid checkout, with no recurring debit or automatic renewal. A pending checkout can be resumed, including after a failed payment attempt. A pending purchase retains its chosen plan and cannot be switched to a different plan.

Prices, quotas and discounts are saved on purchase so later plan changes cannot alter the purchased benefits. Discounts are calculated on the server and saved at booking/request creation; there are no retroactive discounts or client-supplied prices. Rentals are paid through the existing approved-booking checkout using that saved discounted amount. Shared ride requests show the discounted contribution; the existing driver/admin approval process remains, and shared-ride contribution collection is not implemented by the rental payment endpoint.

## Razorpay activation

Set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` and `RAZORPAY_WEBHOOK_SECRET` in `backend/.env` (or the server environment). Only the public key ID is sent to Checkout. Configure automatic payment capture, then configure the public HTTPS webhook URL `/api/payments/webhook` with `payment.authorized`, `payment.captured` and `payment.failed`. Restart the backend after setting credentials. Full gateway setup is in [payment-maps-setup.md](payment-maps-setup.md).

Checkout uses Razorpay Orders and the existing web/native SDK. A checkout callback alone grants no membership: the backend verifies its HMAC signature, ownership, provider order, currency, amount and captured status. Signed webhooks also activate memberships when the browser closes before verification. Activation is idempotent and retries do not extend expiry or reset credits. An authorization alone grants no benefits. Failed membership payment attempts reuse the provider order instead of opening a second chargeable order. Without configured keys the catalogue remains reviewable and purchases return 503.

No provider refund, auto-renewal mandate, prorated upgrade or off-platform advertising purchase is implemented. Native Razorpay checkout requires a development/release build rather than Expo Go. Provider credentials and HTTPS webhook delivery must be tested with Razorpay test mode before live payments.

## Database and checks

Startup replaces the old `booking_1_active_1` payment index with a partial `booking_active_v2` index and adds membership indexes. This retains all payment records and permits booking payments and membership payments to coexist. Database credentials need permission to create/drop indexes. Back up the database before production rollout as usual.

Run:

```powershell
npm test
node --test backend/tests/subscriptions.integration.js
npm run typecheck --prefix mobile
node backend/tests/subscriptions.browser.js
```

The integration suite creates and drops only a randomly named `rbike_subscription_test_*` database on the configured MongoDB host, simulates Razorpay and makes no real charges. Browser checks use the running local server, installed Microsoft Edge and simulated account/payment responses; they do not change application accounts. Desktop/mobile screenshots are written to the system temporary directory. Credentials are still required to validate an actual Razorpay test payment and webhook delivery.
