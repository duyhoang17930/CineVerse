# P12 evidence — public gateway and browser adapters

## Implemented

- Added the public gateway allow-list for account, catalog, cinema, booking, payments, retail and Support routes. No route accepts a caller-selected host or internal path.
- Authenticated domain operations send the browser session cookie to Identity for verification, derive the UUID actor from Identity's response, and send that actor only over the private service call. Refreshed/cleared Identity cookies are forwarded to the browser.
- Every mutation requires an approved `Origin` and matching double-submit CSRF cookie/header. The CSRF bootstrap preserves an existing token, sets a readable cookie and exposes the token in a response header for cross-origin browser clients.
- Gateway calls use service-specific tokens and bounded timeouts. Failures return safe error objects. Logs include service and error type but not bodies, cookies, user IDs, or upstream URLs.
- Added a 300-request/minute BFF limit and a stricter 5-per-10-minute public feedback limit, bounded query/body schemas, idempotency validation, conditional ETag forwarding, safe cache-control forwarding and revision headers.
- CORS preflight now accepts `If-None-Match` and exposes ETag, revision, CSRF, replay and request-ID headers.
- Added typed browser clients for public operations and typed Catalog/Cinema/Scheduling adapters for the existing data ports. Idempotency keys can be retained by callers across retries. Browser URLs are restricted to `/api/...`; service addresses and credentials are not bundled into the frontend.
- Added `venueSlug` schedule filtering so the existing scheduling port can request a specific cinema instead of incorrectly treating a venue as a city.
- Added the public [Gateway OpenAPI contract](../services/gateway/openapi.yaml), local gateway configuration, and a production fixture guard. The existing fixture UI renders unchanged in development; production builds render a branded unavailable state until pages are connected to these adapters.

## Checks

- `npm run build:backend` — passed.
- `npm run typecheck:backend` — passed.
- `npm run build` — passed.
- `npm run format:check` — passed.
- `docker compose -f compose.backend.yml config --quiet` — passed.
- `git diff --check` — passed.
- No automated tests were run for this phase.

## Deferred gates

- Page components still import fixtures directly. API adapters are source-ready but have not replaced those reads. The production guard prevents those fixture screens, including fake checkout flows, from being presented as live data.
- Connect screens page by page and implement their API-backed loading, empty, error and stale quote/hold states while preserving the supplied visual reference. Only enable production rendering after that work is accepted.
- The user will create and link the Supabase development project later. Migrations, Auth flows, rights-approved content/media, schedules, pricing, products, and Support consent policy still need hosted configuration and owner-approved records.
- The feedback consent version remains unset and fails closed until its text is approved. Payment initiation remains unavailable until a provider is contracted.

This phase implements the BFF and adapters, not hosted Supabase acceptance or complete screen cutover.
