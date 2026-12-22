<p align="center">
  <img src=".github/assets/banner.svg" alt="CineVerse: book seats, snacks and merch, with a full admin console behind it" width="100%">
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-19-149ECA?style=flat-square&logo=react&logoColor=white" alt="React 19">
  <img src="https://img.shields.io/badge/Node.js-22-5FA04E?style=flat-square&logo=nodedotjs&logoColor=white" alt="Node.js 22">
  <img src="https://img.shields.io/badge/PostgreSQL-7_databases-4169E1?style=flat-square&logo=postgresql&logoColor=white" alt="PostgreSQL 7 databases">
  <img src="https://img.shields.io/badge/Docker-Compose-2496ED?style=flat-square&logo=docker&logoColor=white" alt="Docker Compose">
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#payments-vnpay">Payments</a> ·
  <a href="SECURITY.md">Security</a>
</p>

<p align="center">
  <img src="https://skillicons.dev/icons?i=react,ts,tailwind,vite,nodejs,express,postgres,docker" alt="Built with react, ts, tailwind, vite, nodejs, express, postgres, docker">
</p>

CineVerse is a cinema website with an admin console. Customers browse films, showtimes and
cinemas, book seats with snacks, and pay through VNPay. They can also read articles and promotions
and buy merchandise from the CineTag shop. Staff manage the catalogue, schedules, prices, offers,
stock and support cases in the admin console at `/admin`.

## Features

| | |
| --- | --- |
| 🎬 **Browse** | Films, showtimes, cinemas, people, articles and promotions |
| 💺 **Book** | Seat map with timed seat holds, plus snacks |
| 💳 **Pay** | Signed VNPay links, with the payment confirmed server to server |
| 🛍️ **Shop** | CineTag merchandise with carts and stock |
| ⭐ **Earn** | Stars collected on confirmed ticket orders and spent at checkout |
| 🛠️ **Manage** | Admin console for the catalogue, schedules, prices, offers, stock and support cases |

The frontend is React 19, TypeScript, Tailwind and Vite, in `src/`. The backend is a set of Express
microservices behind one public gateway, in `services/`. Each service has its own PostgreSQL
database, and everything runs with Docker Compose.

## Quick start

You need Node.js 22, Docker Desktop, and an ngrok account if you want to test VNPay's payment
notifications.

```sh
npm ci
cp .env.backend.example .env        # then fill in the values (see Configuration)
docker compose -f compose.backend.yml up -d --build   # databases, migrations, services, ngrok
npm run dev                         # website on http://localhost:5173
```

| Address                     | What it is                                                                                               |
| --------------------------- | -------------------------------------------------------------------------------------------------------- |
| http://localhost:5173       | Website (Vite dev server)                                                                                |
| http://localhost:5173/admin | Admin console (needs a staff account; see [staff provisioning](ops/runbooks/staff-role-provisioning.md)) |
| http://localhost:3001       | Public gateway API (`/api/...`)                                                                          |
| http://localhost:4040       | ngrok inspector (requests reaching the public tunnel)                                                    |
| `localhost:54331`–`54337`   | The seven PostgreSQL databases, for database tools                                                       |

Stop everything with `docker compose -f compose.backend.yml down`. Data is kept in Docker volumes.
Add `-v` only if you really want to delete every database.

If the browser shows HTTP 431, clear the cookies for `localhost` or restart `npm run dev`. The
dev server accepts request headers up to 64 KiB.

## Architecture

```mermaid
flowchart LR
  B([Browser]) --> G["Gateway :3001<br/>sessions, CSRF, rate limit"]
  G --> I["identity<br/>accounts, Stars"]
  G --> C["catalog<br/>films, articles"]
  G --> N["cinema<br/>schedules, prices"]
  G --> K["booking<br/>seat holds, orders"]
  G --> P["payments<br/>VNPay"]
  G --> R["retail<br/>CineTag shop"]
  G --> S["support<br/>cases"]
  V([VNPay]) -- "payment notification<br/>through ngrok" --> G
```

- Only the gateway is exposed. Domain services run on the private Docker network, and each one
  checks a service token on every internal call.
- Each service owns its own database (`cineverse_<service>`) and never reads another service's
  tables. Services talk to each other over private HTTP APIs and transactional outbox events.
- Shared code lives in `packages/`: `http` (server bootstrap), `database`, `contracts` (Zod
  schemas), `events` (outbox and inbox) and `media` (signed media URLs, Cloudinary).
- Each service publishes its API contract as `services/<service>/openapi.yaml`. The
  [gateway contract](services/gateway/openapi.yaml) covers the public API.

Background notes: [backend decisions](plans/backend_decisions.md),
[security model](SECURITY.md),
[seat holds and race conditions](plans/seat_hold_concurrency.md).

## Configuration

All settings live in `.env`, which is git-ignored. `.env.backend.example` lists every key with a
comment. The groups that need attention:

| Keys                                                                                                                                | Purpose                                                                                                                                           |
| ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `*_DB_PASSWORD`, `POSTGRES_ADMIN_PASSWORD`, `*_SERVICE_TOKEN`, `*_SIGNING_KEY`, `SESSION_COOKIE_SECRET`, `SUPPORT_DATA_HASH_SECRET` | Database logins and internal secrets. Generate new random values for every environment. Tokens must be at least 32 characters.                    |
| `SITE_URL`, `CORS_ORIGINS`, `VITE_PUBLIC_API_BASE_URL`, `MEDIA_PUBLIC_BASE_URL`                                                     | Public addresses. Local defaults point at `localhost`.                                                                                            |
| `CATALOG_MEDIA_PROVIDER`, `CLOUDINARY_URL`                                                                                          | Image storage. Film, cinema, article and shop images are served from Cloudinary.                                                                  |
| `SMTP_URL`, `AUTH_EMAIL_FROM`, `EMAIL_CONFIRMATION_REQUIRED`                                                                        | Sign-up, password-reset and ticket emails. Without `SMTP_URL`, the email links are written to the identity log and ticket emails are skipped.     |
| `VNPAY_*`                                                                                                                           | VNPay merchant credentials and URLs. See [Payments](#payments-vnpay).                                                                             |
| `NGROK_AUTHTOKEN`, `NGROK_DOMAIN`                                                                                                   | Public tunnel for VNPay's payment notifications.                                                                                                  |
| `HOLD_TTL_SECONDS`                                                                                                                  | How long selected seats are held (default 300 seconds, maximum 900).                                                                              |
| `BOOKING_STARS_MINOR_PER_POINT`, `BOOKING_STARS_CURRENCY`                                                                           | Value of one Star at checkout. Leave both empty to turn off Stars redemption.                                                                     |
| `BOOKING_STARS_EARN_PERCENT`                                                                                                        | Share of the amount paid that a confirmed ticket order earns in Stars, rounded down (default 5; 0 turns earning off). Needs the two values above. |
| `CONSENT_*_VERSION`                                                                                                                 | Approved policy versions that customer consents are recorded against.                                                                             |

After changing `.env`, run `docker compose -f compose.backend.yml up -d` again; a plain restart
doesn't reload the values. For a production start (`NODE_ENV=production`), the services also
require HTTPS URLs, email confirmation with an `smtps:` server, and an explicit hold time.

## Payments (VNPay)

The [payments README](services/payments/README.md) describes the flow in detail. In short:

1. The customer creates an order, and the payments service returns a signed VNPay payment link.
   The payment expires when the seat hold does.
2. VNPay notifies the payments service through the public IPN URL. The service checks the
   signature, terminal code and amount. Booking then confirms the hold, marks the seats sold,
   applies any promotion or Stars, and confirms the order.
3. VNPay sends the customer back to `/payment/vnpay`, which checks the same signed result and
   shows it.

CineTag shop orders use the same flow (`orderType: retail`): Retail marks the order `paid` and turns
its reserved stock into sold stock.

If a payment arrives after the seat hold expired, the seats are not sold. The order moves to
`reconciliation` and the payment is marked `late_success`, so staff can refund it.

**Local setup**

1. Set `VNPAY_TMN_CODE` and `VNPAY_HASH_SECRET` from the sandbox merchant account.
2. Set `NGROK_AUTHTOKEN` and `NGROK_DOMAIN`, using your free static domain from the ngrok
   dashboard.
3. Set `VNPAY_IPN_URL=https://<NGROK_DOMAIN>/api/v1/payments/vnpay/ipn` and register the same URL
   in the [VNPay sandbox merchant portal](https://sandbox.vnpayment.vn/merchantv2/).

The `ngrok` Compose service starts the tunnel with the backend. Don't also run `ngrok` by hand:
only one agent can use a static domain at a time.

To pay in the sandbox, use VNPay's test card: bank NCB, card number `9704198526191432198`,
holder `NGUYEN VAN A`, issue date `07/15`, OTP `123456`.

## Database and migrations

- **Migrations** live in `db/migrations/`. A file runs only if it is listed for its database in
  `migrationSets` in [scripts/db-migrate.mjs](scripts/db-migrate.mjs), so add new files there.
- **The `db-migrate` container** runs at every start, before the services. It applies each listed
  migration once and records it in `public.cineverse_migrations`. It then re-runs the seeds in
  `db/seeds/`, which only insert rows that are missing. Run it on its own with
  `npm run db:migrate`.
- **The `media-init` container** gives the media volumes to the unprivileged service user once
  at start-up.
- **Content changes are versioned.** Published catalogue records are never edited in place. A
  change creates a new version, which goes through review and publishing, and the previous
  version is archived. Data migrations follow the same pattern.

More detail: [Docker database setup](db/README.md).

## Content imports

The demo catalogue was imported from galaxycine.vn and rebranded as CineVerse:

- films, genres and running times;
- cinemas, IMAX listings, promotions, articles and shop images;
- the schedule runs to 2027-01-01.

Each import has two scripts in `scripts/`. The `capture-galaxy-*.mjs` scripts read the source
site into dated JSON files in `db/imports/`. The `generate-galaxy-*-import.mjs` scripts turn those
files into migrations. Images are copied to Cloudinary rather than linked from the source site.
Shop stock (`20261114000015_retail_demo_stock.sql`) is random demo data.

## Scripts

| Command                                       | What it does                                                                    |
| --------------------------------------------- | ------------------------------------------------------------------------------- |
| `npm run dev` / `build` / `preview`           | Frontend dev server, type check plus production build, and preview of the build |
| `npm run build:backend` / `typecheck:backend` | Build or type-check the shared packages and every service                       |
| `npm run db:migrate`                          | Run the migration container once                                                |
| `npm run format` / `format:check`             | Prettier on source and tests                                                    |
| `npm run test:ui`                             | Playwright UI tests                                                             |

`npm run test:ui` uses the local Chrome at `C:/Program Files/Google/Chrome/Application/chrome.exe`;
set `CHROME_PATH` to use another Chromium.

## Repository layout

| Path                  | Contents                                                                                                                               |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `src/`                | Frontend: `features/` (pages and admin), `components/`, `api/` (typed gateway client), `app/routes.ts` (URL aliases and layouts)       |
| `services/<service>/` | Express service code, `openapi.yaml` and README                                                                                        |
| `packages/`           | Shared backend libraries                                                                                                               |
| `db/`                 | Migrations, seeds, import data and the database init script                                                                            |
| `scripts/`            | Migration runner, Galaxy import tooling, asset tooling                                                                                 |
| `tests/`              | Playwright UI tests and integration tests                                                                                              |
| `ops/runbooks/`       | [Deployment and recovery](ops/runbooks/deployment-and-recovery.md), [staff role provisioning](ops/runbooks/staff-role-provisioning.md) |
| `plans/`              | Design notes, implementation plans and phase evidence                                                                                  |
| `artifacts/`          | Local test reports and screenshots (git-ignored)                                                                                       |

## Known gaps

- **Unknown running times.** 16 unreleased films have no running time, because the source lists
  0 for them.
- **No refunds.** Refunds and late-payment handling are manual; staff see `late_success`
  attempts in the admin payments view.
- **Shop fulfilment.** CineTag orders can be paid through VNPay, but there is no delivery address,
  pickup or fulfilment step yet.
- **Contact details.** The footer and support pages use placeholder phone and tax numbers.
