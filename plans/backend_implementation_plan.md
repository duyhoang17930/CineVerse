# CineVerse microservice backend implementation plan

Revision: 2026-10-28. This plan follows the completed cinema UI phases. Backend progress and phase evidence are tracked in [backend_phase_checklist.md](backend_phase_checklist.md). The frontend remains on local fixtures until its adapter cutover phase.

## 1. Product and scope

Build a TypeScript and Express backend using Supabase Auth, Postgres and Storage. It must support the UI journeys: browse films and cinema information; find showtimes; reserve seats; price tickets, concessions, offers and Stars; create an order; pay through configured providers; retrieve a ticket; manage an account; browse CineTag; and send support feedback.

The browser talks only to a public Express gateway/BFF. It never selects service hosts or connects directly to service-owned tables. Internal services have distinct code, deployment and data ownership. Supabase supplies infrastructure; it does not erase service boundaries.

The repository has a future public API client at src/api/client.ts, typed feature ports under src/services/ports/, and fixture adapters under src/services/mock/. These are the frontend integration seam. Current booking/payment behavior is a demo; captured prices, dates, account details, and QR codes are not production configuration or credentials.

Scope covers the cinema product. It excludes saved HTML, promoting capture fixtures to live inventory, and unreferenced recruitment workflows. Content import requires an owner to verify current text, image rights and publication status. Real payment activation requires provider agreements and sandbox certification.

### Delivery rules

1. Use a supported Node.js LTS selected in P0, TypeScript strict mode, Express, validation at every HTTP boundary, and Supabase Auth/Postgres/Storage.
2. Keep one independently deployable Express app per service. The gateway is the only application API exposed to browsers. Payment webhooks have separate provider-facing ingress.
3. Every table has one writing service. Other services read via versioned API or event-fed projection, never by joining another service's tables.
4. Use explicit migrations, least-privilege roles, restrictive grants and RLS where user-scoped access applies. Never put service-role keys, provider secrets or database credentials in browser/source control.
5. Validate requests and environment at startup. Use stable IDs, UTC timestamps, integer minor units, explicit currencies and versioned schemas.
6. The client submits IDs and choices, never an authoritative total, price, discount, role, seat status or payment result. The backend recalculates every quote.
7. Make retried money/inventory mutations idempotent. Use transactional outboxes and deduplicating inboxes for events/webhooks.
8. Treat holds, voucher use, Stars and payment as concurrent/failure-prone. Define expiry, retry, compensation and reconciliation before checkout.
9. Use synthetic development data. Historical captures may seed test-only datasets after review, never live prices, showtimes, users or payment payloads.
10. Do not expose stack traces, SQL, internal URLs, provider payloads or personal data in public errors/logs. Use structured logs, correlation IDs, metrics and readiness checks.
11. Replace mock adapters feature by feature; keep the fixture path usable until a feature has an accepted API contract.
12. Complete each phase gate, update the checklist and make a separate implementation commit.

## 2. Current state and UI capability inventory

There is no Express service, Supabase project configuration, migration, service deployment or real auth/payment implementation in the repository. The UI calls no backend today. VITE_PUBLIC_API_BASE_URL is an unused future BFF setting.

| UI capability                                        | Current behavior                | Backend capability                                                                            |
| ---------------------------------------------------- | ------------------------------- | --------------------------------------------------------------------------------------------- |
| Movies, people, reviews, articles, policies and FAQs | Typed fixtures                  | Published read APIs, search/filter/pagination, editorial administration and versioned content |
| Cities, cinemas, experiences and facilities          | Fixtures                        | Venue records, media, auditorium configuration and public detail                              |
| Showtimes and price panels                           | Captured dates and quotes       | Schedule administration, availability and authoritative expiring price quotes                 |
| Seats and checkout                                   | Browser reducer/session storage | Inventory, atomic expiring holds, order/quote state and server-side expiry                    |
| Concessions, vouchers and Stars                      | Local catalog/demo voucher      | Eligible items, price snapshots, offer caps and reward accounting                             |
| Provider choice and MoMo                             | Non-payable local state         | Provider adapter, attempts, signed callbacks and reconciliation                               |
| CineTag                                              | Local cart                      | Product availability, cart, checkout and order status if enabled                              |
| Account and membership                               | Anonymous/local                 | Supabase Auth, profile, consent, tier and Stars ledger                                        |
| Feedback                                             | Validated locally, unsent       | Support case, abuse controls, retention and staff access                                      |
| Careers capture                                      | Informational                   | No application API until separately designed                                                  |

See the [completed UI plan](ui_implementation_plan.md) and [55-row evidence](ui_final_evidence.md). Backend contracts support their routes/states and report unavailable data honestly.

## 3. Target architecture and ownership

```mermaid
flowchart LR
  Web[React browser] -->|HTTPS session| BFF[Express public gateway]
  BFF --> Identity[Identity and membership]
  BFF --> Catalog[Catalog and content]
  BFF --> Venue[Cinema and scheduling]
  BFF --> Booking[Reservations and orders]
  BFF --> Payment[Payment]
  BFF --> Retail[CineTag commerce]
  BFF --> Support[Support]
  Identity --> Auth[Supabase Auth]
  Identity --> IdDB[(Identity database)]
  Catalog --> CatDB[(Catalog database)]
  Venue --> VenueDB[(Cinema database)]
  Booking --> BookDB[(Booking Supabase project)]
  Payment --> PayDB[(Payment database)]
  Payment -->|initiate and query| Provider[Contracted provider]
  Provider -->|signed webhook| Payment
  Retail --> RetailDB[(Retail database)]
  Support --> SupportDB[(Support database)]
  Booking -->|outbox| Queue[Managed message broker]
  Queue --> Booking
  Queue --> Identity
  Queue --> Retail
  Web -->|public media URL| Storage[Supabase Storage/CDN]
```

The gateway checks sessions, rate-limits/validates requests, applies public contracts and composes reads. It does not own booking/payment rules. Internal calls use private networking and authenticated service identity. Clients never receive internal service addresses.

| Deployable               | Owns                                                                                                            | Does not own                                    |
| ------------------------ | --------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| Public gateway/BFF       | Public routes, session boundary, limits, response composition and public errors                                 | Domain tables, prices, payment truth            |
| Identity and membership  | Supabase Auth integration, profiles, consent, tier, Stars ledger and account lifecycle                          | Password storage or order pricing               |
| Catalog and content      | Movies, people, credits, localized editorial, policies, FAQs, display copy and media metadata                   | Showtimes, seats or payment                     |
| Cinema and scheduling    | Cities, venues, auditoriums, facilities, versioned layouts, showtimes, screenings and ticket price rules/quotes | Temporary holds, orders or payment              |
| Reservations and booking | Seat inventory, holds/expiry, orders/line snapshots, checkout transitions, concessions and voucher claims       | Provider credentials or mutable catalog master  |
| Payments                 | Attempts, provider references, verified callbacks, reconciliation/refund state                                  | Seat ownership or browser-declared payment      |
| CineTag commerce         | Products, stock, cart/orders and fulfilment reference                                                           | Cinema concessions or seat inventory            |
| Support                  | Feedback cases, status, retention and staff access                                                              | Membership, booking or recruitment applications |

Offer editorial copy lives in Catalog/Content. Voucher eligibility/caps are enforced in Reservations/Booking so claims can coordinate with an order. Identity owns Stars; redemption is reserved and captured/released against an order. Module extraction needs a migration and contract plan.

### Supabase topology

Production target: separate Supabase project/database per data-owning service, with one central Supabase Auth issuer. Each service owns credentials and migrations. Cross-project references are UUIDs and API/events, never foreign keys.

Development integration uses one hosted `cineverse-dev` project with isolated schemas because the local Docker daemon is unavailable. This is not independent database isolation and does not change the production target. Each service receives a non-login runtime role restricted to its own schema; provision distinct login credentials before service connections are enabled. Do not expose service schemas through the Data API or add cross-schema joins. Scope Storage buckets by owner. Realtime may refresh seat views but never proves a seat available or held.

### Public contract outline

These are contract families; P0 defines exact JSON/public paths in OpenAPI. The BFF may compose calls but never exposes private routes.

| Capability | Illustrative operation                                       | Authority                       |
| ---------- | ------------------------------------------------------------ | ------------------------------- |
| Account    | Register, sign in/out, refresh, profile, membership, history | Identity                        |
| Catalog    | Movie list/search/detail, people, articles, policies, FAQs   | Catalog/content                 |
| Venue      | City/cinema detail, facilities, sessions and price quote     | Cinema/scheduling               |
| Seat map   | Layout and current availability                              | Reservations plus cinema layout |
| Hold       | Create, inspect, release; create requires idempotency        | Reservations                    |
| Order      | Quote/create from hold/items/voucher; retrieve ticket        | Reservations/booking            |
| Payment    | Start attempt for payable order and read status              | Payments                        |
| Retail     | Products, cart and merchandise order                         | CineTag                         |
| Support    | Submit/retrieve authorized case                              | Support                         |

Responses use stable IDs, availability and priceQuoteId/expiresAt for expiring quotes. Errors use stable code, safe message, correlation ID and optional field errors. Bound pagination/list sizes; do not return raw service errors.

### Booking and payment state

```mermaid
stateDiagram-v2
  [*] --> Draft
  Draft --> Held: create hold
  Held --> Quoted: validate order
  Quoted --> AwaitingPayment: create attempt
  AwaitingPayment --> Paid: verified callback
  Paid --> Confirmed: confirm hold and issue ticket
  Held --> Expired: hold TTL
  Quoted --> Expired: hold TTL
  AwaitingPayment --> Failed: definitive failure
  AwaitingPayment --> Expired: payment deadline
  Failed --> AwaitingPayment: permitted retry
  Paid --> Reconciliation: hold not confirmable
  Reconciliation --> Refunded: refund verified
  Expired --> [*]
  Confirmed --> [*]
```

Hold creation is one transaction: validate an on-sale session, lock inventory rows, reject sold/held seats, create an expiring hold and mark all requested seats held. Constraints prevent concurrent double wins. Expiry workers release only seats still owned by that hold.

The order is a server-calculated snapshot of session, seats, venue, ticket quote, concession prices, promotion and fees. Payment initiation needs a payable order and active hold. Signed provider callbacks are verified/replay-limited/deduplicated. Browser redirect never confirms payment.

Booking owns both the hold and order database boundary, so it can atomically turn a live hold into a payable order. The saga crosses Booking and Payments: persist each service transition and outbox row atomically, and reuse an operation ID on retry. If payment succeeds after Booking can no longer confirm the hold, open reconciliation and follow the approved refund/seat-recovery policy; never sell another seat or report an unconfirmed order complete.

## 4. Data ownership and security

| Owner                | Initial records                                                                | Invariants                                                                  |
| -------------------- | ------------------------------------------------------------------------------ | --------------------------------------------------------------------------- |
| Identity             | Auth users, profiles, consent, members, Stars ledger/reward reservations       | Stable Auth UUID, append-only ledger, no replicated passwords               |
| Catalog/content      | Movies, credits, people, translations, articles, policies, FAQs, media         | Locale, publication state/window, rights and attribution                    |
| Cinema/scheduling    | Cities, venues, auditoriums, layout versions, sessions, price rules/quotes     | Valid venue/movie/auditorium relations; quote tied to revision and expiry   |
| Reservations/booking | Session seats, holds, orders, lines, voucher claims, idempotency, outbox/inbox | One holder/sold owner per seat; legal state transitions; totals match lines |
| Payments             | Attempts, provider refs, webhook inbox, refunds, reconciliation                | Event applied once; tied order/currency; no card data                       |
| CineTag              | Products, variants, inventory movements, carts, orders                         | Atomic stock, price snapshot and owner-scoped access                        |
| Support              | Cases, status history, attachment metadata, audit                              | Minimum fields, restricted access and retention                             |

### Identity and session

Use Supabase Auth for credentials, verification, recovery and supported identity providers. The Identity service validates access-token claims with Supabase Auth's JWKS-backed `getClaims` and refreshes near expiry. The gateway proxies auth operations and never returns tokens to JavaScript; Identity seals access and refresh tokens in a 12-hour HttpOnly, SameSite=Lax cookie (Secure, `__Host-` in production). Mutations require a matching CSRF cookie/header and allow-listed Origin. Guest checkout and account deletion remain disabled until their privacy and retention policies are approved.

Allow guest checkout only after policy defines secure ticket retrieval/support. Bind guest orders to a revocable high-entropy secret or verified contact; store only a secret hash. Sequential IDs never authorize access.

### Supabase controls

- UI does not call Supabase directly. Disable unintended business-table Data API access, revoke broad grants and use RLS as defense in depth.
- User requests use user claims where RLS applies. Privileged workers have separate server secrets and audited narrow operations.
- Service credentials cannot access another service's project/schema. Separate environments and secret namespaces.
- Enable TLS, secure cookies, strict CORS, CSRF, body limits, validation, rate limits, safe headers and private networking.
- Store provider credentials in deployment secret manager. Encrypt/audit required provider tokens; never store PAN/CVV. Verify callback signature and replay window.
- Audit privileged content/price/layout/Stars changes. Correct financial history with compensating entries, not edits.
- Define account export/deletion and support retention. Scrub logs/traces/fixtures of tokens, contact details, cookies and provider payloads.
- Use synthetic identities and sandbox providers outside production.

### API, money and operations

- Generate OpenAPI from validated schemas; review API/event changes as compatibility changes.
- Use integer VND and explicit currency. Finance defines rounding, fees, stacking/refunds. Capture prices are not live prices.
- Mutations accept idempotency keys scoped to actor/operation. Persist key, payload fingerprint and result with the effect. Reject key reuse with different payload.
- Select a managed durable broker in P0. Outbox/inbox events include ID, type/version, time, aggregate/version and trace ID; exclude sensitive payment data.
- Bound timeouts/retries, use jitter/circuit breakers, health/readiness and graceful shutdown. Do not retry non-idempotent provider calls without provider idempotency.
- Track API errors/latency, hold conflicts/expiry, order/payment lag, webhook duplicates, queue age and reconciliation. Define alerts and owners.

## 5. Phased delivery

Every phase ends with its gate, reviewed migrations/contracts, relevant checks, checklist update and separate implementation commit. This planning task authorizes no external payment, communication or production rollout.

### P0 — Confirm requirements, data authority and deployment decisions

**Dependency:** completed UI plan. **Size:** medium.

1. Walk UI journeys and feature ports; mark public/private data and account-required actions.
2. Assign owner/freshness to each record and name sources for catalog, venue, price, schedule, concession, policy and media.
3. Decide guest checkout, retrieval, verification, cookies/CSRF, retention, consent, roles and audit.
4. Obtain provider agreements, callback instructions, sandbox credentials, supported methods and late-payment/refund policy.
5. Select pinned Node LTS, workspace layout, deployment/network, broker, secret manager, domains, Supabase projects, backups and region.
6. Approve project topology and cost. Default to Auth plus isolated service databases; document shared-project isolation limits if chosen.
7. Set booking concurrency, latency/availability and recovery goals; name support owner.
8. Record data classification and content/image rights. Captures remain test-only without approval.

**Deliverables:** decision record, owner matrix, threat/privacy model, source inventory and initial OpenAPI journey contract. Record assumptions and open owner decisions in [backend_decisions.md](backend_decisions.md). **Gate:** framework work may begin from documented defaults; production data, identity policy, payment and hosting remain gated until owners approve them.

**Commit:** docs(backend): define service ownership and delivery decisions.

### P1 — TypeScript workspace and Express service foundation

**Dependency:** P0. **Size:** medium.

1. Preserve current React root; add npm workspaces for services/packages without moving frontend.
2. Create separate Express packages. Shared packages contain contracts, schemas, errors and observability utilities, not domain logic/models.
3. Pin tools; configure strict TS, formatting/lint, build/check, environment validation and lockfile policy.
4. Standardize request ID, body limits, safe headers, logs, error handler, liveness/readiness and graceful shutdown.
5. Add Docker builds and local commands. Keep internal ports private. Publish API schema/client artifacts.
6. Create gateway/service skeletons without fake-success routes.

**Gate:** clean build per package, health behavior, no secrets in image/source, UI commands unchanged.

**Commit:** build(backend): establish Express service workspace.

### P2 — Supabase projects, migrations and access

**Dependency:** P1. **Size:** large.

1. Provision the hosted development integration project and Auth. Keep production DBs, storage and credentials isolated by owner.
2. Define SQL migrations, forward-fix policy, service roles, grants, RLS and timestamp/UUID rules.
3. Add per-owner metadata and outbox/inbox/idempotency tables as needed.
4. Add synthetic reset/seed commands and protection against destructive production migrations.
5. Generate DB types per service from its own migrations, never a cross-service client.
6. Configure scoped Storage buckets/policies.
7. Test migration replay and non-production backup restore.

**Gate:** fresh/repeated migrations, role denial/RLS; one service credential cannot access another; restore steps recorded.

**Commit:** feat(backend): provision isolated Supabase ownership and migrations.

### P3 — Identity, profiles and membership

**Dependency:** P2. **Size:** large.

1. Integrate Auth registration, login/logout, verification, recovery, refresh and revocation.
2. Implement approved BFF session/cookie boundary, CSRF/origin checks and guest policy.
3. Add profile, consent, tier, append-only Stars ledger and staff/customer roles.
4. Add ownership checks, auth rate limits and safe uniform errors.
5. Define export/delete and audited support workflow under retention policy.
6. Never seed saved capture identities/balances.

**Gate:** auth lifecycle works; user cannot access another profile; forged/expired/CSRF requests fail.

**Commit:** feat(identity): implement Supabase auth and member profiles.

### P4 — Catalog, editorial, media and search

**Dependency:** P2. **Size:** large.

1. Define movie, cast/crew, genre, rating, artwork, locale and publish schemas.
2. Implement bounded list/detail/shelf/search/filter with stable ordering and explicit unknown/unpublished states.
3. Store verified media rights and upload approved assets to Storage.
4. Model articles, policies, FAQ and service copy as content records, not generated page trees.
5. Add draft/review/publish, audit, cache invalidation and locale fallback.
6. Import only owner-approved content; historical text is not current legal/commercial advice.
7. Normal search uses catalog; captured empty result is a test state.

The Catalog service contract remains private to the service network until P12 adds explicit gateway routes. Without
approved content owners and staff role assignment, authoring is owner-controlled through migration/import operations;
the Catalog runtime is read-only. Published records are versioned, source-attributed and immutable, while unapproved or
expired media rights never produce public asset URLs.

**Gate:** stable pagination, correct visibility, explicit unknown slugs and no public drafts/private media.

**Commit:** feat(catalog): implement movie and editorial APIs.

### P5 — Cinema, auditorium, schedule and price quote

**Dependency:** P2; parallel P4. **Size:** large.

1. Create cities, venues, contacts, facilities, galleries, auditoriums and versioned layouts.
2. Create sessions with venue, movie, screen, format, times, sales state and inventory identity.
3. Implement venue/detail, schedule, screening and facilities APIs.
4. Build expiring quotes from approved ticket-class/day/time/venue/format/eligibility/fee rules.
5. Version layouts/pricing; existing holds retain their versions.
6. Add validated operator import/edit/approval, preview and audit. Browser never submits price.

The service exposes private read contracts until P12. Schedule rows reference catalog movie slugs without cross-schema
foreign keys. Venue, auditorium, layout, session and pricing records stay empty until their owners approve source data.
Quote creation accepts ticket classes and quantities only, stores server-calculated line/fee snapshots under an
idempotency key, and fails when the session is closed or no single approved rule matches.

**Gate:** valid session relationships; closed sessions cannot be booked; unknown dates/prices unavailable, not copied.

**Commit:** feat(cinema): implement venue schedules and price quotes.

### P6 — Seat inventory and temporary holds

**Dependency:** P5. **Size:** large; concurrency-critical.

1. Model inventory by session/stable seat ID. Cinema owns layout; Reservations owns availability.
2. Implement seat view, atomic hold create/get/release, TTL, idempotency and access control.
3. In one transaction lock and validate all rows, create hold and mark seats. Reject whole group if any seat fails.
4. Enforce uniqueness/legal state in Postgres and Express. Expiry releases only seats still owned by that hold.
5. Publish hold events through outbox. Realtime refresh is advisory; write API revalidates.
6. Check contention, retries, expiry/cancel races, worker retries, restart and group atomicity.

**Gate:** simultaneous last-seat claims yield one winner; expiry releases once; client cannot claim sold seats or extend another hold.

**Commit:** feat(reservations): add atomic seat holds and expiry.

### P7 — Booking orders, concessions and quotes

**Dependency:** P5, P6. **Size:** large.

1. Add immutable ticket/concession/fee/discount/total/currency line snapshots.
2. Validate session/hold with owner APIs, recalculate prices and recheck expiry at order creation.
3. Add seven concessions only after current prices/eligibility are verified.
4. Implement order create/read/cancel with idempotency, payload fingerprint and persisted result.
5. Model monotone transitions and quote expiry with explainable lines.
6. Requote quantity changes. Never trust browser/sessionStorage or the captured 140,000 VND total.
7. Persist state change and outbox event atomically.

**Gate:** stale choices invalidate quote; retries do not duplicate orders; totals reproduce from lines. 50,000 + 90,000 is synthetic test data only.

**Commit:** feat(booking): implement orders and authoritative checkout quotes.

### P8 — Promotions, voucher claims and Stars

**Dependency:** P3, P7. **Size:** large.

1. Define dates, eligibility, caps, per-user limits, stacking, funding and cancel behavior with business/finance.
2. Return short-lived eligibility bound to member/order/lines.
3. Reserve caps atomically; capture on confirmed booking or release on cancel/expiry.
4. Reserve/capture/release Stars through Identity ledger; client cannot set balance.
5. Make transitions idempotent; define behavior during identity outage.
6. Return safe specific errors without disclosing another user's data.

**Gate:** no concurrent overspend; failed orders release value; totals match ledger/quote.

The source implementation uses exclusive benefits: one voucher or Stars redemption per order. Voucher codes are
stored as hashes; campaign records require a funding owner and source attribution, and no campaign is seeded.
Booking reserves campaign caps in the order transaction and releases them on cancellation or expiry. Stars points
are owned by Identity and reserve/capture/release through an idempotent private API and Booking outbox. The
conversion rate and currency are unset by default, so Stars redemption stays unavailable until finance approves
both values. The gateway and payment service must not treat an order with a pending or failed Stars reservation as
payable.

**Commit:** feat(offers): implement voucher eligibility and Stars ledger.

### P9 — Payment provider orchestration

**Dependency:** P7, P8. **Size:** large; financial boundary.

1. Implement only contracted providers with sandbox instructions. Keep clients out of browser/booking code.
2. Create attempts for one payable order, amount, currency, method and idempotency key; ignore client amount.
3. Return provider redirect/deep-link/short-lived QR only as required; redact from logs/order reads.
4. Verify callback signature, time/replay, schema and event deduplication before mutation.
5. Verify provider status as needed. Browser return displays status only.
6. Implement failure/cancel/timeout/retry/refund/reconciliation and late success after hold expiry.
7. Sandbox-certify duplicate, reordered, forged, late, cancel, outage and refund paths.

**Gate:** no double charge/confirm on retry; forged/stale callback fails; inconsistency reconciles; no card number/CVV.

The implementation records owner-scoped, idempotent payment attempts only after reading the authoritative order
through Booking; callers cannot submit price or currency. Since no provider is contracted, attempts remain
`provider_unconfigured` and no callback route or success simulation is enabled. The provider adapter, signature
verification, refund/late-success orchestration and sandbox certification remain gated on Finance's provider and
settlement decisions.

**Commit:** feat(payments): add provider attempts and verified callbacks.

### P10 — CineTag commerce

**Dependency:** P2, P3; provider reuse after P9 if approved. **Size:** medium/large.

1. Verify products, SKUs, prices, rights, stock and publication.
2. Implement list/detail and owner-scoped cart; validate IDs, quantities and current prices.
3. Reserve stock atomically; define cancellation, abandoned carts and fulfilment.
4. Keep shipping/returns/order separate from ticket booking unless approved.
5. Do not invent addresses or fulfilment promises.

**Gate:** invalid/out-of-stock product fails safely; no oversell; customers cannot read another cart/order.

The source implementation uses empty, source-attributed product/price tables, owner-scoped carts, immutable order
snapshots, atomic stock reservations, cancellation and expiry release. Product images are exposed only with current
rights attribution. No products, inventory, addresses or fulfilment terms are seeded. Retail checkout remains
separate and cannot start a payment until the provider contract supports retail orders.

**Commit:** feat(retail): implement CineTag catalog and cart orders.

### P11 — Support and feedback

**Dependency:** P1, P3. **Size:** medium.

1. Persist validated cases with explicit consent and safe response.
2. Add rate/spam controls, retention and staff audit; decide verified-email policy.
3. Private attachments only if approved; scan and limit type/size.
4. Serve FAQ/service copy through Catalog or Support API.
5. Keep careers informational; no CV/application endpoint without design/privacy approval.

**Gate:** retries deduplicate; submitter cannot read staff notes/another case; tests use synthetic PII.

The source implementation accepts bounded feedback with explicit consent and a configured consent version,
deduplicates retries, throttles by keyed email hash, and keeps case reads/notes behind a distinct internal staff
token. It appends consent and status audit records, excludes request content from logs, and purges resolved or spam
cases after the configured retention period. The consent version remains unset until privacy/product owners approve
the exact text; public UI integration must wait for that approval and its explicit consent control.

**Commit:** feat(support): persist feedback with controlled staff access.

### P12 — Public gateway and frontend adapter cutover

**Dependency:** relevant P3-P11 services. **Size:** large.

1. Finalize the BFF contract for account, catalog, venue/session, seat/hold, quote/order, payment, retail and support.
2. Verify identity on private calls; derive actor IDs from the Identity session; map internal URLs/errors behind the BFF.
3. Define read caching; never publicly cache user, hold, order, member or payment data.
4. Apply an explicit route allow-list, rate/body limits, CORS, CSRF and bounded pagination. No generic proxy.
5. Provide typed browser clients and adapters for current data ports. Connect screens in small increments without changing the captured UI.
6. Fixture mode is honored only in development. Production reports service unavailability and cannot fake checkout success.
7. Map timeout/loading/empty/error and stale quote/hold states for each connected screen.
8. Cut over reads first, then account/checkout behind flags with rollback.

The gateway contract and typed adapters are implemented in P12. API mode now connects movie discovery/detail, cinema schedules/detail, search, account and membership, editorial content, feedback, ticket booking/payment status, and CineTag products/cart/orders through the public Gateway. Fixture mode remains development-only. Production stays on the unavailable state until API mode, the public Gateway URL, and an explicit UI-acceptance flag are configured. Hosted data, visual acceptance and owner approval remain separate gates. No fixture-driven checkout or successful payment is exposed in API mode.

**Gate:** browser calls only BFF; OpenAPI matches; no internal host/secret in build; errors differ from empty results.

**Commit:** feat(gateway): publish versioned BFF and connect UI adapters.

### P13 — Event delivery and saga hardening

**Dependency:** P6-P9, P10. **Size:** medium.

1. Select durable broker in P0 and publish the versioned event envelope. The relay remains unstarted until a publisher is selected.
2. Implement leased outbox delivery, bounded retries, dead-letter retention, transactional inbox dedup and age monitoring.
3. Persist checkout saga/compensations so restart resumes safely after broker semantics are selected.
4. Add event-fed order/member history projections and rebuild procedure.
5. Check broker outage, duplicate/reordered/poison messages, restart, replay and partial outage; audit replay.

**Gate:** no committed change lost before publish; duplicates safe; saga resumes; failures alert an owner.

**Commit:** feat(events): harden outbox delivery and checkout saga.

The versioned envelope, broker-neutral relay, transactional inbox helper and outbox schema fields are implemented in P13. No publisher is configured: Supabase Queues is currently marked Public Alpha and the production platform owner has not selected or approved a broker. Relay activation, durable delivery proof, saga replay and age alerts remain gated.

### P14 — Security, observability, administration and deployment readiness

**Dependency:** P1-P13. **Size:** large.

Source work delivered in this phase:

1. Set an explicit trusted proxy hop count (default zero) and reject service URL paths, credentials, query strings and fragments.
2. Make Gateway readiness depend on Identity and all six domain services; add Compose process liveness checks.
3. Require a separate staff tool credential, a live Identity session tied to the named actor, and an Identity-owned permission check for Support case access.
4. Make Identity runtime staff roles read-only and require audited owner SQL for role assignment/revocation.
5. Add CI format/build/typecheck, dependency audit, secret scanning and non-publishing image builds, plus security and recovery runbooks.

The hosted security grant review, role provisioning drill, restore/key rotation exercise, alert routing, private ingress, image publishing and staff workflows beyond Support remain deployment gates. The in-memory rate limiter must use a shared store before Gateway horizontal scaling. The user will create the Supabase development project later.

**Gate:** hosted grants/RLS, staff-role audit, restore and migration rehearsal, alerts/runbooks accepted, and deployment network/secret controls verified. Source readiness does not satisfy these hosted checks.

**Commit:** `ops(backend): harden staff authorization and deployment readiness`.

### P15 — End-to-end acceptance and controlled launch readiness

**Dependency:** all phases. **Size:** large.

This phase prepares the launch acceptance packet and owner evidence record. It maps every public Gateway API group to an acceptance journey, names required business/platform approvals, records the evidence to capture, and lists deployment stop conditions. It does not claim acceptance until those journeys are exercised against the user's hosted project and a selected payment/broker/hosting environment.

1. Exercise account/session, catalog/search/content, cinema/schedule/quote, seat holds, booking/orders, offers/Stars, payment, CineTag and Support journeys against synthetic hosted data.
2. Prove contention, idempotency, expiry, cancellation, payment callback/reconciliation, staff authorization, consent and retention behavior.
3. Review the saved-reference UI across all 55 routes at desktop and mobile sizes; confirm API empty/loading/error states and production fixture rejection.
4. Capture target-environment dependency, load, timeout, broker-loss, recovery, alert and graceful-degradation evidence.
5. Obtain named data/rights, privacy, support, pricing, provider, platform and operations approvals; record remaining defects and owners.
6. Proceed to a staged release only after a separate go/no-go. Keep payment independently disabled until its provider certification is accepted.

The acceptance matrix is in [backend_p15_release_readiness.md](backend_p15_release_readiness.md). Do not mark P15 accepted while the Supabase project, data, provider, broker, hosting, alerts or owners are unavailable. Automated acceptance tests are not added or run as part of this source-only delivery.

**Gate:** no unowned severity-one/two defect, no double-book/charge path, recovery demonstrated, and named owners accept the launch checklist.

**Commit:** `docs(backend): prepare controlled launch acceptance packet`.

## 6. Dependencies and milestones

```mermaid
flowchart TD
  P0[0 Decisions] --> P1[1 Express workspace] --> P2[2 Supabase and migrations]
  P2 --> P3[3 Identity]
  P2 --> P4[4 Catalog]
  P2 --> P5[5 Cinema and schedule]
  P5 --> P6[6 Seat holds] --> P7[7 Orders]
  P5 --> P7
  P3 --> P8[8 Offers and Stars]
  P7 --> P8 --> P9[9 Payment]
  P7 --> P9
  P2 --> P10[10 CineTag]
  P3 --> P10
  P1 --> P11[11 Support]
  P3 --> P11
  P3 --> P12[12 Gateway and UI]
  P4 --> P12
  P5 --> P12
  P6 --> P12
  P7 --> P12
  P8 --> P12
  P9 --> P12
  P10 --> P12
  P11 --> P12
  P6 --> P13[13 Events and saga]
  P7 --> P13
  P9 --> P13
  P10 --> P13
  P12 --> P14[14 Operations] --> P15[15 Acceptance]
  P13 --> P14
```

Milestone A: environment, identity and public reads. B: scheduling and holds. C: orders, member benefits and sandbox payment. D: commerce/support, browser cutover and operational readiness. Payment activation/public launch require separate go/no-go.

## 7. Decisions before affected phases

P0 records answers and owners; these questions do not block creating this plan.

| Decision                         | Safe default to assess                                                           | Owner                     |
| -------------------------------- | -------------------------------------------------------------------------------- | ------------------------- |
| Supabase project count/cost      | Isolated service projects in production; local schemas as documented convenience | Platform/finance          |
| Deployment/network/broker        | Managed containers and durable broker; internal ports stay private               | Platform                  |
| Current data source              | Named operator/import with approval; captures are not live                       | Cinema/content operations |
| Guest checkout/retrieval         | Verified contact or revocable high-entropy secret                                | Product/security          |
| Browser session/CSRF             | Secure HttpOnly cookies through BFF plus CSRF/origin defense                     | Security/frontend         |
| Provider/settlement/late success | Sandbox until agreements and hold-expiry/refund policy exist                     | Finance/payment           |
| Voucher stacking/Stars           | Explicit versioned policy; reject ambiguous discounts                            | Product/finance           |
| Content rights/policy            | Content/legal approval for copy, assets and translations                         | Content/legal             |
| Support PII/retention            | Minimum fields, restricted roles and explicit retention                          | Support/privacy           |
| Load and recovery                | Agree peak/SLO/RPO/RTO before sizing                                             | Product/platform          |

## 8. Acceptance checklist

See [backend_phase_checklist.md](backend_phase_checklist.md).

- Every public route has schema, auth rule, owner, errors and rate limit.
- Every table/event has one authoritative service and migration owner.
- Browser has no service credential/secret or trusted price.
- Concurrent seat, voucher, Stars and stock changes are atomic.
- Payment truth comes from verified provider evidence; late/failure states reconcile.
- Migrations, RLS/grants, backup/restore, alerts and rollback are exercised.
- UI fixtures remain development-only and cannot fake production success.
- Production data stays synthetic until verified/approved by its owner.
- Each implementation phase runs its planned checks; this plan-only change changes no application code.
