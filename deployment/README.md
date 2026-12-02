# Server deployment

The previous contents of this file contained credentials. Rotate the database password and JWT secret before deployment. Do not reuse those values.

The release serves the Expo web app and Express API on one HTTPS domain. Native apps can use that domain as EXPO_PUBLIC_API_URL. Production design previews are disabled.

## Server prerequisites

Use a Linux server with Docker Engine and the Compose plugin, a domain with its DNS A/AAAA records pointing to the server, and inbound TCP ports 80/443 (plus optional UDP 443). Configure MongoDB separately, with server network access and backups. This release does not create or migrate a database.

## Install

Upload the release contents to a new application directory on your server. Keep the previous release for rollback. Copy deployment/production.env.example to .env.production. Set APP_DOMAIN, a new MONGO_URI and a new random JWT_SECRET directly on the server. To accept payments, also set PAYMENT_PROVIDER=RAZORPAY and the matching Key ID and Key Secret from Razorpay's selected mode. Never use test credentials for live charges. Restrict that file with chmod 600. Never commit it.

In the Razorpay Dashboard, enable automatic capture and add a webhook for `https://YOUR_DOMAIN/api/payments/webhook` with `payment.authorized`, `payment.captured` and `payment.failed`. Set `RAZORPAY_WEBHOOK_SECRET` in `.env.production` to the same webhook signing secret. Rebuild and restart the app after changing server environment variables. Keep all credentials out of the browser and mobile builds.

Run from the release directory:

```sh
docker compose build
docker compose up -d
docker compose ps
```

Caddy requests and renews TLS certificates automatically. The proxy starts after the app health check succeeds. Check readiness with `curl --fail https://YOUR_DOMAIN/api/health`. Test registration/login, rental listings, a booking upload and administrator review before opening the service to customers.

## Operations

Use `docker compose logs --tail=100 app proxy` for troubleshooting. Uploads persist in the uploads Docker volume; back up that volume and MongoDB. Never run `docker compose down -v` unless you intentionally want to delete persisted uploads and certificate data.

For updates, preserve .env.production and the same Compose project name/directory so volumes are reused. Build before replacing the running service. Roll back by rebuilding the retained previous release with the same environment and volumes. Database changes require a separate migration/rollback plan.

For the first administrator only, set SEED_ADMIN=true plus ADMIN_EMAIL, ADMIN_PHONE and ADMIN_PASSWORD (12+ characters), start once, confirm the account, then remove the bootstrap credentials and set SEED_ADMIN=false. There is no default administrator password.

## Verification limits

The deployment configuration requires Docker validation on the target server. Local application checks do not verify TLS, DNS, MongoDB connectivity or a real device. Booking overlap protection and transactional shared-ride approvals remain incomplete; evaluate these before accepting real customer bookings.
