# P12 evidence — public gateway and browser cutover

## Implemented

- Added the public Gateway allow-list for account, catalog, cinema, booking, payments, retail and Support routes. No route accepts a caller-selected host or internal path.
- Authenticated domain operations send the browser session cookie to Identity for verification, derive the UUID actor from Identity's response, and send that actor only over the private service call. Refreshed/cleared Identity cookies are forwarded to the browser.
- Every mutation requires an approved `Origin` and matching double-submit CSRF cookie/header. Gateway calls use service-specific tokens and bounded timeouts. Failures return safe error objects.
- Added rate limits, bounded query/body schemas, idempotency validation, conditional ETag forwarding, safe cache-control forwarding and revision headers. Browser URLs are restricted to `/api/...`; service addresses and credentials are not bundled into the frontend.
- Added typed browser clients and Catalog/Cinema/Scheduling adapters for the existing data ports.
- Connected movie listing, search, detail, people credits, editorial article, membership/policy, venue, schedule, support, account, ticket booking, payment status and CineTag product/cart/order views to the Gateway in API mode. Auth UI uses Identity register/login/recovery/session/logout routes.
- Ticket checkout reads live seat state, creates owner-scoped holds, requests server-priced checkout quotes and creates orders. The browser shows the returned price only. Expired quotes are rejected before order creation and backend errors remain visible.
- Payment UI records/reads attempts and displays `provider_unconfigured`; it never renders a payment QR or implies that payment succeeded. Retail orders remain separate from ticket payment.
- API mode is explicit through `VITE_CINEVERSE_DATA_MODE=api` and requires `VITE_PUBLIC_API_BASE_URL`. Fixture mode is development-only. Production stays on the unavailable screen until API mode, the public Gateway URL, and `VITE_CINEVERSE_UI_ACCEPTED=true` are configured.

## Checks

- `npm run build` — passed (TypeScript check and Vite production build).
- `npm run build:backend` — passed.
- `npm run typecheck:backend` — passed.
- `docker compose -f compose.backend.yml config --quiet` — passed.
- Prettier check — passed.
- `git diff --check` — passed.
- No automated tests were added or run.

## Deferred gates

- The user will create and link the Supabase development project later. Hosted migrations, Auth email flow, owner-approved catalog/content/media, venues, schedules, prices, products, and feedback consent configuration remain pending.
- Review all 55 reference routes at desktop/mobile sizes against hosted API data, including error/empty/loading, stale quote, expired hold, authorization and media-rights behavior. This visual/hosted acceptance gate remains open.
- Non-transactional campaign and amenity copy still requires owner-approved published content before production acceptance. Recruitment remains outside backend scope.
- Support submission fails closed until consent text/version is approved. Payment initiation remains unavailable until a provider is contracted and certified. Durable broker and operations acceptance remain pending under P13-P15.

This is a source implementation phase, not hosted Supabase acceptance or production approval.

Commit: this P12 source cutover commit.
