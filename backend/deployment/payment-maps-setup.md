# Razorpay and Google Maps setup

The integration currently covers **rental booking payments**, **prepaid monthly/yearly memberships** and **Google Maps route previews for shared rides**. Bike discovery maps, live tracking and payouts are not part of this setup.

## 1. Add Razorpay test credentials

1. Sign in to the [Razorpay Dashboard](https://dashboard.razorpay.com/) and switch to **Test Mode**.
2. Generate a test API Key ID and Key Secret.
3. Open `backend/.env` locally and set:

   ```dotenv
PAYMENT_PROVIDER=RAZORPAY
RAZORPAY_KEY_ID=rzp_test_TwpW7GzgFPmK71
RAZORPAY_KEY_SECRET=eTEkZC4cmXRBXZh5e1K7NRwI
RAZORPAY_WEBHOOK_SECRET=
   ```

   Keep the Key Secret and webhook secret on the backend only. Never put them in the mobile `.env`, source code, or a chat message.

4. In the Razorpay Dashboard, enable automatic payment capture. A booking is marked paid only when a captured payment has been verified.
5. Add a webhook pointing to `https://<your-public-backend-host>/api/payments/webhook`, using the same webhook secret. Subscribe to `payment.authorized`, `payment.captured`, and `payment.failed`.
   Razorpay cannot deliver webhooks to localhost. Use a public HTTPS staging backend to test webhooks; the app's server-side payment verification still runs locally.

The backend creates orders from stored booking and membership prices, verifies the checkout signature, checks the payment with Razorpay and processes signed webhooks. Checkout reuses an existing order after a failed attempt. To recover a delayed or interrupted checkout, open the approved booking and select **Check payment status**, or select **Resume payment** on the pending membership plan.

## 2. Configure Google Maps Platform

1. Create/select a project in the [Google Cloud Console](https://console.cloud.google.com/), enable billing, and enable **Routes API**, **Maps SDK for Android**, and **Maps SDK for iOS**.
2. Create a **server key** for Routes API. Restrict its API access to Routes API; in production also restrict it to your backend's stable egress IP.
3. Create a separate **mobile Maps SDK key**:
   - Android application restriction: package `com.rbike.mobile` plus the SHA-1 fingerprint for each development/release signing key.
   - iOS application restriction: bundle ID `com.rbike.mobile`.
   - Restrict API access to the relevant Maps SDKs.
4. Add the server key to `backend/.env`:

   ```dotenv
   GOOGLE_MAPS_SERVER_API_KEY=your_server_routes_key
   ```

5. Copy the mobile example if you do not already have a mobile `.env`:

   ```powershell
   Copy-Item mobile\.env.example mobile\.env
   ```

   Then set `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY` to the restricted mobile SDK key. This key is included in the native app, so restrict it by app identity; never use the server key here.

6. Route previews are computed when a driver publishes a shared ride and saved with that ride. The route API uses two-wheeler routing. Rides published before the server key is configured will not have a saved route preview.

## 3. Point the mobile app at the backend

Set `EXPO_PUBLIC_API_URL` in `mobile/.env` to the backend origin with `/api`:

```dotenv
# Android emulator
EXPO_PUBLIC_API_URL=http://10.0.2.2:5000/api

# iOS simulator or Expo web instead:
# EXPO_PUBLIC_API_URL=http://localhost:5000/api

# Physical phone instead: use the computer's LAN IPv4 address and same Wi-Fi.
```

The API client accepts either a URL with or without the `/api` suffix. Keep the backend port reachable from the selected device.

## 4. Run and build

Start the backend from the repository root:

```powershell
npm start
curl.exe http://localhost:5000/api/health
```

For a web preview, from the repository root:

```powershell
npm run web --prefix mobile -- --port 8081
```

The web checkout uses Razorpay Checkout.js. The native Razorpay SDK requires a custom development build; it does not run inside Expo Go. From `mobile`:

```powershell
npx expo prebuild
npx expo run:android
```

For iOS, use macOS/Xcode and run `npx expo run:ios`. A development build can also be produced with the existing EAS development profile.
Rebuild after changing native Maps keys or native modules. After changing mobile `.env`, restart Expo.

## 5. Test safely

1. Sign in using a test account, submit a rental, then have an administrator approve it.
2. On that approved booking, select **Pay securely with Razorpay**. Use the test payment methods shown in Razorpay's Test Mode documentation. No real money is charged.
3. Confirm the booking shows payment captured only after backend verification; verify the Razorpay webhook delivery from a public HTTPS staging host.
4. Purchase a rider membership before publishing a ride. For Maps, publish a shared ride with valid origin and destination names, then open its route preview. Without a Routes API key, the text ride remains available but no Google route is shown.
5. Confirm the backend health endpoint reports `{"status":"ready"}`.

Before going live, replace test keys with live keys, use HTTPS, restrict and rotate keys, configure the production webhook URL, monitor provider billing, and test refund/cancellation operations separately. This integration does not implement refunds, automatic recurring debits, owner payouts, or payment reconciliation exports.
