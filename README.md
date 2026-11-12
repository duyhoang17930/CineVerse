# CineVerse UI

React, TypeScript and Tailwind frontend implementing the 55 supplied cinema UI references. The cinema homepage is `/`; recruitment is an isolated ancillary route.

## Run

```sh
npm ci
npm run dev
```

Build: `npm run build`. Preview: `npm run preview`.

Dev/preview accept request headers up to 64 KiB for localhost cookies. If HTTP 431 occurs, restart with `npm run dev` or clear cookies for the development hostname. This does not change production gateway limits.

## Backend foundation

Express workspaces are under services/; shared HTTP bootstrap code is in packages/http/. Start the local service set with `docker compose -f compose.backend.yml up --build`. Compose starts seven separate PostgreSQL containers, one for each data-owning service, applies per-database migrations, and starts the apps. The public gateway is exposed at http://localhost:3001; domain services have no host-published ports. To run only the gateway from the host, set CORS_ORIGINS=http://localhost:5173 and run npm run dev:gateway.

npm run build:backend compiles the shared packages and service workspaces. Identity owns password authentication, sessions, profiles and Stars in its PostgreSQL database. Catalog serves published movie and editorial data, Cinema serves venues, schedules and server-priced quotes, Booking manages seat inventory, checkout quotes, orders and member benefits, Payments stores idempotent attempts against Booking-owned totals, Retail serves published CineTag products with owner carts and stock reservations, and Support stores consented feedback with staff controls. Media files use service-local persistent Docker volumes and short-lived signed Gateway URLs. Payment initiation remains unavailable until a provider is configured; retail orders remain separate from ticket bookings. Domain APIs are private. The browser uses the public BFF through typed adapters in API mode. See the [gateway](services/gateway/openapi.yaml), [catalog](services/catalog/openapi.yaml), [cinema](services/cinema/openapi.yaml), [booking](services/booking/openapi.yaml), [identity](services/identity/openapi.yaml), [payments](services/payments/openapi.yaml), [retail](services/retail/openapi.yaml) and [support](services/support/openapi.yaml) contracts, [Docker database setup](db/README.md), [backend decisions](plans/backend_decisions.md), [implementation plan](plans/backend_implementation_plan.md), and [phase checklist](plans/backend_phase_checklist.md).

Copy `.env.backend.example` to `.env` for local service settings. Use `VITE_CINEVERSE_DATA_MODE=fixtures` for the local reference UI; fixture mode is development-only. Set `VITE_CINEVERSE_DATA_MODE=api` and `VITE_PUBLIC_API_BASE_URL=http://localhost:3001` to use the Gateway-backed screens. Production stays fail-closed until `VITE_CINEVERSE_UI_ACCEPTED=true` is set after hosted UI/API acceptance. The browser adapters call `/api/...` routes only. The gateway requires service URLs and tokens before it starts.

Database initialization and service-scoped migrations are under `db/`. The seven containers publish host ports 54331–54337 for local database tools; each service connects only to its own database and volume. The `db-migrate` container applies each migration once and loads development fixture seeds where available. Use `npm run db:seed:generate` after fixture changes. See [Docker database setup](db/README.md).

Security boundaries and owner-only staff provisioning are documented in [SECURITY.md](SECURITY.md) and the [staff provisioning runbook](ops/runbooks/staff-role-provisioning.md). Deployment, recovery and hosted acceptance gates are in the [deployment runbook](ops/runbooks/deployment-and-recovery.md) and [P15 release readiness packet](plans/backend_p15_release_readiness.md).

## Implementation and evidence

See the [UI implementation plan](plans/ui_implementation_plan.md), [UI phase checklist](plans/ui_phase_checklist.md), and [55-row UI evidence](plans/ui_final_evidence.md). The Express backend is documented in the [backend implementation plan](plans/backend_implementation_plan.md) and [backend phase checklist](plans/backend_phase_checklist.md). Saved HTML files remain references under requirements/ui_html and are never served by the application.

- `src/app/routes.ts`: public URL aliases and cinema/payment/recruitment layout ownership.
- `src/domain/`, `src/fixtures/`, `src/assets/catalog.ts`: explicit movie, schedule, seat, concession, provider, merchandise, editorial and venue records.
- `src/features/`, `src/components/`, `src/SiteLayout.tsx`: authored React pages, named article/policy bodies, shared cinema controls and focus-managed dialogs.
- `src/services/ports/`, `src/services/mock/`: catalog/scheduling service boundaries with ready, empty, error and delayed scenarios. `src/api/`: credentialed public gateway client, typed BFF contracts and API port adapters. `packages/events/` contains the versioned outbox/inbox delivery foundation; broker selection remains pending.
- `scripts/`: read-only inventory and image extraction/review tooling. The image manifest is tooling metadata. No HTML-to-React/document conversion, fuzzy runtime asset lookup or generic snapshot renderer remains.

`tests/fixtures/reference-routes.json` maps the 55 captures to public routes. `openReference` seeds captured booking states only inside tests; capture IDs are not application routes or domain identifiers. The special empty-search scenario preserves the captured Karaoke query while normal search returns catalog matches.

## Local UI behavior and limits

The default development mode uses local fixture demonstrations for booking, inventory, prices, vouchers, loyalty, accounts, retail cart and payment. API mode replaces those operations with Gateway requests and owner-scoped server state. Feedback is never sent in fixture mode; API mode requires the backend's approved consent version. Payment initiation remains unavailable without a provider, and neither mode uses captured live QR/payment identifiers. Recruitment collects no CV or application data.

Missing sessions, prices, detail pages, pagination data, trailers and one unverified profile credit image have explicit unavailable states. Cinema map images are static source previews linked to Maps. Source offer dates and policy text are preserved as reference content. Desktop structure and assets follow the HTML; mobile/tablet are authored responsive adaptations because matching mobile captures were not supplied. Captured private account names are replaced with logged-out or anonymous local state. See the final evidence document for these deliberate differences.

API mode connects movie discovery and detail, cinema schedules and detail, search, sign-in/register/recovery, support feedback, ticket booking/payment status and CineTag products/cart/orders to the Gateway. Editorial and legal copy still require approved published catalog records before a production content cutover. Setting only `VITE_PUBLIC_API_BASE_URL` does not activate API mode.

## Validation

```sh
npm run format:check
npm run build
npm run test:ui
```

Playwright uses local Chrome (`C:/Program Files/Google/Chrome/Application/chrome.exe`); set `CHROME_PATH` for another installed Chromium. The preview origin is `http://[::1]:4173`. To avoid this Windows host's exhausted ephemeral TCP range, `tests/fixtures/browser.ts` serves the real production-build bytes through Playwright's local request transport. Browser contexts, storage and navigation remain isolated per test; no page markup is mocked.

The suite covers all 55 routes and substantive content/interaction checks: exact catalog counts, H7/140,000 VND booking, dependent resets, refresh/back, expiry, sold/grouped/max seats, concessions, provider consent/return/cancellation, filters, gallery, account dialogs, keyboard focus and cart persistence. `tests/ui/fidelity.spec.ts` records source/app top/middle/bottom at 1440/1280 and checks 768/390/360 adaptations. Review artifacts are ignored under `artifacts/ui/p15/`; they are not automatically approved pixel-diff baselines.

Use `npm run format` to format source and tests. Saved HTML, image assets and screenshot artifacts are excluded.
