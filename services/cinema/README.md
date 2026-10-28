# Cinema service

Cinema owns cities, venues, contacts, facilities, auditoriums, versioned layouts, sessions, ticket classes, approved
pricing rules, and expiring price quotes. Its runtime uses only `CINEMA_DATABASE_URL`; other services never query these
tables directly.

The service listens on port 3103 directly and port 3000 in Compose. Compose does not publish the service port. All
`/internal/v1/cinema` routes require `X-CineVerse-Service-Token` matching `CINEMA_SERVICE_TOKEN`. Staff routes also
verify the sealed Identity session and requested permission. The Gateway derives the staff ID before forwarding it.

## Read API and quotes

OpenAPI contract: [openapi.yaml](openapi.yaml).

- `GET /internal/v1/cinema/cities` and `/venues`: bounded published venue data.
- `GET /internal/v1/cinema/venues/{slug}`: public contacts, facilities, auditoriums, current layout versions and
  approved gallery images.
- `GET /internal/v1/cinema/staff/venues` and `/staff/venues/{id}`: permission-checked, no-store venue records across
  workflow states, including contact, facility, auditorium, and layout history metadata. These routes do not sign
  media or permit writes.
- `GET /internal/v1/cinema/staff/schedules` and `/staff/schedules/{id}`: permission-checked session schedules across
  workflow states for a local date.
- `GET /internal/v1/cinema/staff/pricing-rules`: permission-checked, versioned pricing rule summaries. All staff reads
  are bounded and no-store; schedule and price authoring remains disabled pending owner workflow approval.
- `GET /internal/v1/cinema/schedules`: sessions for a local `YYYY-MM-DD`, optionally filtered by city and movie slug.
  Only future, published, open sessions are listed.
- `GET /internal/v1/cinema/sessions/{id}`: one open future session.
- `GET /internal/v1/cinema/sessions/{id}/layout`: validated seat groups for the session's published layout version; Booking uses this contract to synchronize inventory.
- `POST /internal/v1/cinema/quotes`: server-calculated ticket price quote. The client submits a session, ticket class
  and quantity; it cannot submit amount, fee or currency. The route requires an `Idempotency-Key` header and stores
  the selected session/rule versions and line totals. A quote expires after two minutes.
- `GET /internal/v1/cinema/quotes/{id}`: read the unexpired quote for another internal service.

Schedule cursors use the cinema publication revision and fail with `409 CURSOR_STALE` after a schedule change.
Published sessions require a published city, venue, auditorium and layout. A quote requires one unambiguous current
price rule for every requested ticket class; missing or conflicting prices fail closed. Quote creation is serialized
by idempotency key, and retries with a different request body return `409 IDEMPOTENCY_CONFLICT`.

## Source and pricing gates

The migration creates no cities, venues, sessions, layouts or prices. Captured UI fixtures are not imported as current
commercial data. Published source-owned records require a source owner and reference. Prices use explicit currency,
local weekday/time, format, ticket class, validity dates, priority and version. Member eligibility, promotions, fee
policy and hold behavior remain in P8/P6 pending owner decisions.

Venue galleries use the private `cinema-private` bucket. Storage signs five-minute URLs only while the matching rights
record is approved and current. The service uses the Supabase publishable key and never receives the service-role key.
Runtime database permissions are read-only except for inserting and reading immutable quote records. No operator write
API is exposed until venue, pricing owners and staff roles are approved.

## Local startup

Set `CINEMA_DATABASE_URL`, `CINEMA_SERVICE_TOKEN`, `IDENTITY_SERVICE_URL`, `IDENTITY_STAFF_SERVICE_TOKEN`, `SUPABASE_URL`,
and `SUPABASE_PUBLISHABLE_KEY` in the root `.env`.
Run `npm run build:backend` once, then `npm run dev:cinema`. Hosted migration and Storage policy checks remain pending
until the user creates and links `cineverse-dev`.
