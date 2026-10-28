# CineVerse backend implementation phase checklist

Tracks [backend_implementation_plan.md](backend_implementation_plan.md). Fixture UI is development-only; API mode uses the public Gateway. Production payment and launch require separate operational go/no-go.

## Phase gates

| Phase | Scope                                          | Status                                                                  | Evidence / commit                              |
| ----- | ---------------------------------------------- | ----------------------------------------------------------------------- | ---------------------------------------------- |
| P0    | Decisions, data authority and inventory        | Complete: technical defaults recorded; owner approvals remain open      | 589b5bd / backend_decisions.md                 |
| P1    | Express workspace and service foundation       | Complete; Docker daemon unavailable for image build                     | See P1 evidence / phase commit                 |
| P2    | Supabase topology, migrations and access       | Source implementation complete; hosted project validation pending       | P2 source implementation commit                |
| P3    | Identity, sessions and membership              | Source implementation complete; hosted Auth lifecycle pending           | P3 identity commit                             |
| P4    | Catalog, editorial and media APIs              | Source implementation complete; hosted/data-owner acceptance pending    | P4 source commit                               |
| P5    | Cinema, schedules, auditorium and pricing      | Source implementation complete; hosted/data-owner acceptance pending    | P5 source commit                               |
| P6    | Atomic seat inventory and holds                | Source implementation complete; hosted concurrency gate pending         | [P6 evidence](backend_p6_evidence.md)          |
| P7    | Booking orders, concessions and quotes         | Source implementation complete; approved price and hosted gates pending | [P7 evidence](backend_p7_evidence.md)          |
| P8    | Promotion claims and Stars accounting          | Source implementation complete; business and hosted checks pending      | [P8 evidence](backend_p8_evidence.md)          |
| P9    | Payment attempts, callbacks and reconciliation | Attempt source scaffold complete; provider and sandbox gates pending    | [P9 evidence](backend_p9_evidence.md)          |
| P10   | CineTag commerce                               | Source implementation complete; catalog and hosted stock gates pending  | [P10 evidence](backend_p10_evidence.md)        |
| P11   | Support submissions                            | Source implementation complete; consent and staff-role gates pending    | [P11 evidence](backend_p11_evidence.md)        |
| P12   | Public gateway and frontend cutover            | Source integration implemented; hosted visual acceptance pending        | [P12 evidence](backend_p12_evidence.md)        |
| P13   | Outbox, broker and saga                        | Relay/inbox foundation complete; broker and saga wiring gated           | [P13 evidence](backend_p13_evidence.md)        |
| P14   | Security, operations and deployment readiness  | Source implemented; hosted and owner gates pending                      | [P14 evidence](backend_p14_evidence.md)        |
| P15   | End-to-end acceptance and launch readiness     | Acceptance packet implemented; environment acceptance pending           | [P15 packet](backend_p15_release_readiness.md) |

## Delivery checklist

- [ ] P0: Assign service/data owners and authoritative source owners.
- [ ] P0: Resolve guest flow, session/CSRF, topology, broker, deployment, payment/refund, privacy and SLO.
- [x] P1: Add Express workspaces while preserving frontend commands.
- [x] P1: Standardize config, errors, logging, health, containers and contracts.
- [x] P2: Add hosted-dev config, owner/runtime roles, isolated service schemas, scoped Storage buckets, and guarded migration/type commands.
- [ ] P2: Create and link the hosted `cineverse-dev` project; apply migrations; verify service schema isolation and grants.
- [ ] P2: Verify RLS/grants, Storage and non-production restore.
- [x] P3: Implement gateway-proxied Auth routes, sealed server cookies, CSRF checks, profile/membership schema and append-only Stars ledger.
- [ ] P3: Verify Auth confirmation/recovery/refresh/revocation against hosted project and configure email redirects/delivery.
- [x] P4: Add read-only published catalog/search/shelf/editorial APIs, versioned source-attributed records, rights-gated media URLs, stable pagination and cache revision metadata.
- [ ] P4: Import and publish only owner-approved catalog/content; verify media rights, workflow/audit and schema isolation on `cineverse-dev`.
- [x] P5: Add venue/auditorium/layout/schedule APIs and idempotent server-priced ticket quotes with version snapshots.
- [ ] P5: Apply migration and verify owner-approved venue, schedule, layout, price and Storage data on `cineverse-dev`.
- [x] P6: Implement versioned inventory, private seat maps, atomic owner-scoped holds, idempotent release and expiry, and transactional outbox events.
- [ ] P6: Prove atomic holds, expiry, release, idempotency and contention.
- [x] P7: Create server-priced order snapshots, owner-scoped checkout quotes and safe retries.
- [ ] P7: Verify approved concession sources and hosted quote/order expiry, cancellation and isolation.
- [x] P8: Add versioned hashed voucher campaigns, atomic caps, Stars reserve/capture/release APIs and retryable Booking outbox handling.
- [ ] P8: Prove voucher caps and Stars reserve/capture/release.
- [x] P9: Persist idempotent attempts from authoritative Booking amounts; keep initiation unavailable without a contracted provider.
- [ ] P9: Certify sandbox callback, late payment, retry, refund and reconciliation.
- [x] P10: Add source-attributed products, owner carts, immutable orders, atomic stock reserve, cancel and expiry.
- [ ] P10: Verify approved products/prices, inventory contention and fulfillment acceptance.
- [x] P11: Persist consented feedback with idempotency, abuse controls, staff-only notes/audit and retention.
- [ ] P11: Approve consent text, verify staff role integration and retention behavior.
- [x] P10: Add verified products, cart ownership, stock and separate order.
- [x] P11: Add durable feedback, staff access, anti-abuse and retention.
- [x] P12: Add an allow-listed BFF, actor verification, CSRF/Origin checks, typed browser clients and OpenAPI contract; production rejects fixture mode.
- [x] P12: Connect core data-backed screens to the typed Gateway adapters; keep fixture behavior development-only and provider handoff fail-closed.
- [ ] P12: Review all reference routes and verify hosted empty/loading/error/stale-quote/expired-hold behavior before production UI acceptance.
- [x] P13: Add versioned event envelopes, leased outbox relay, bounded retry/dead-letter and transactional inbox dedup foundation.
- [ ] P13: Select and wire the durable broker, then prove delivery, replay, restart-safe saga and operational alerts.
- [x] P14: Add trust-proxy controls, Identity-backed Support staff roles/audit, CI scans/builds and deployment/recovery runbooks.
- [ ] P14: Verify hosted grants/RLS and role audit; run restore/key rotation drills; configure ingress, shared rate limits, alerts and on-call.
- [x] P15: Map public Gateway routes to synthetic journey, UI, failure, owner and evidence acceptance gates.
- [ ] P15: Exercise the journeys, concurrency, provider/broker failures and 55-route desktop/mobile UI against the hosted target; collect owner approvals.
- [ ] Every phase: record evidence, review diff, run that phase's checks and commit separately.
- [ ] Before production: approve data/rights, privacy, pricing, provider terms, operations and go/no-go.

## Evidence template

Copy for each completed phase:

```text
Phase:
Scope and service owner:
Migrations / tables / RLS / grants:
Public and internal API/event contracts:
State transitions and failure behavior:
Authorization, privacy and threat cases:
Automated checks and results:
Deployment / dashboard / runbook evidence:
Unresolved data or provider decisions:
Commit:
```

## Final acceptance

- [ ] P0-P15 source phases committed with evidence; hosted acceptance and owner sign-off recorded separately.
- [ ] OpenAPI, migrations, event schemas and data owners are documented.
- [ ] Cross-service access uses APIs/events; credentials are service-owned.
- [ ] Browser calls only BFF; no secrets or trusted totals reach the client.
- [ ] Concurrent seat, voucher, Stars and stock operations cannot apply twice/oversell.
- [ ] Payment comes from verified provider evidence; late-hold compensation is exercised.
- [ ] Guest/account access, privacy, retention, audit, support and staff controls are accepted.
- [ ] Backups restore, alerts fire, queues recover, migrations are rehearsed and rollback documented.
- [ ] No unowned severity-one/two defect remains; launch approval is separate.

[Implementation plan](backend_implementation_plan.md) | [Completed UI plan](ui_implementation_plan.md) | [Final UI evidence](ui_final_evidence.md)

## P1 evidence — 2026-10-28

Added eight independent Express 5 workspace entry points: public gateway, identity, catalog, cinema, booking, payments, retail and support. They share a small HTTP package for startup configuration validation, JSON size limits, Helmet headers, gateway origin allow-list/CORS, request IDs, redacted structured request logs, safe error shape, liveness/readiness routes and graceful SIGINT/SIGTERM shutdown. No business route returns placeholder success. Node 22 is pinned in .nvmrc and the shared Dockerfile; workspace commands preserve the existing root React app.

Local Compose publishes only gateway port 3001 and keeps domain service ports un-published. Development defaults are in .env.backend.example. Supabase and provider credentials were intentionally not added; those are later gated phases.

Validation: npm install completed with zero reported dependency vulnerabilities; npm run format completed; npm run build:backend and npm run typecheck:backend passed for the shared package and all eight workspaces; npm run build passed for the existing UI; docker compose -f compose.backend.yml config parsed successfully. A Docker image build was attempted, but Docker Desktop's daemon pipe is unavailable and this account cannot open/start com.docker.service. The Dockerfile is committed but image build/startup remains unverified until the daemon is available. No automated tests were added or run.

Commit: this P1 phase commit.

## P2 preparation evidence — 2026-10-28

Pinned Supabase CLI 2.122.0 as a root development dependency and initialized `supabase/config.toml`. Added an idempotent migration for service-owned schemas, `NOLOGIN` owner/runtime roles, least-privilege schema/table/sequence grants, and public read-only artwork buckets with MIME and size limits. Added hosted-project setup steps and a dry-run npm script. Production still targets isolated projects by data owner.

Added guarded link, migration dry-run/apply, status and per-service type generation commands. The scripts require `SUPABASE_DEV_PROJECT_REF` to match a Supabase project named `cineverse-dev`, preventing accidental use of another linked project.

The migration has not been applied or executed against PostgreSQL. P2 source implementation is committed; hosted verification remains pending until the user creates and links the CineVerse development project. Migration replay, role denial, Storage behavior and restore remain cloud checks. Local Supabase checks remain unavailable while Docker is unavailable.

## P3 evidence — 2026-10-28

Added shared request contracts; a schema-scoped Postgres pool package; Supabase Auth sign-up, password sign-in, email verification, recovery, password change, refresh and local sign-out through Identity; an allow-listed gateway proxy; 12-hour encrypted HttpOnly cookies; CSRF/origin checks; in-memory auth rate limiting; and profile, membership, customer-role, consent-history and append-only Stars schema. Identity uses only the publishable Auth key and its own database URL. No guest-order path or staff-role assignment API exists.

Checks: backend build and typecheck passed; identity cookie/CSRF unit tests passed (3); Compose config parsed; UI build was previously green and UI files were untouched. Hosted Auth, SQL migration, email and cross-user isolation checks remain pending because the dev project has not been created. This is a source implementation commit, not cloud acceptance.

## P4 evidence — 2026-10-28

Added migration `20261028000002_catalog_content.sql` for versioned, localized movies and editorial content; genres, credits, shelves, source attribution, publication transitions, immutable published versions, transition and media-rights audit, publication revision, and the private `catalog-private` Storage bucket. Catalog runtime receives `SELECT` only. There are no imported or seeded records. The migration rejects publication without a source owner/reference and rejects a score without its source.

Added the private read-only Express API and [OpenAPI contract](../services/catalog/openapi.yaml): bounded movie list/filter/search/detail, shelves, article/policy/FAQ/service-copy list/detail, locale fallback, explicit unpublished/not-found behavior, revision-bound cursors, ETags, short shared cache headers, and five-minute signed URLs for approved/in-date private artwork only. Storage RLS rechecks current media rights before signing. Catalog uses its own database URL and service token. Draft editing is not exposed while staff roles and content ownership remain unapproved. UI fixture ports are unchanged; gateway/browser cutover remains P12.

Checks: backend build and typecheck passed; catalog API tests passed (2); Compose config parsed; Prettier and `git diff --check` passed; existing UI production build passed with no UI source changes. Hosted SQL migration, grant-denial, content import, Storage rights policy and hosted cache behavior remain pending until the user creates `cineverse-dev` and owners approve their sources. This phase does not claim hosted acceptance.

## P5 evidence — 2026-10-28

Added migration `20261028000003_cinema_schedule_pricing.sql` for cities, venues, contacts, facilities, auditoriums, versioned seat layouts, sessions, ticket classes, effective weekday/time/format price rules, durable short-lived quotes, source attribution, audit trails and publication revisions. Session publication requires a published city/venue/auditorium/layout chain; sessions cannot be published in the past. The private `cinema-private` bucket signs only approved, currently valid gallery assets. Cinema runtime can read source data and insert/read quotes, but cannot change venue or pricing records.

Added the private [Cinema OpenAPI contract](../services/cinema/openapi.yaml) and service routes for city/venue/detail/schedule/session reads, plus quote create/read. Dates use each city's timezone. Quotes require a stable idempotency key, select an unambiguous published price rule on the server, snapshot session/rule versions and line/fee totals, and expire after two minutes. Client price/currency fields are rejected. No captured venue, schedule or price values were imported. Gateway/frontend cutover stays in P12; seat inventory/holds stay in P6.

Checks: backend build and typecheck passed; Cinema API/quote tests passed (3); Compose config parsed; Prettier and `git diff --check` passed; UI production build passed without UI source changes. Hosted SQL, Storage policy, role grants, schedule/content authority and real quote behavior remain pending until the user creates `cineverse-dev` and the data owners approve their sources.
