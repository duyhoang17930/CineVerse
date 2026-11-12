# CineVerse backend implementation plan

This plan describes the current TypeScript and Express backend. It follows the completed cinema UI phases and records the
remaining product and deployment gates. The frontend remains fixture-backed by default until API mode is selected.

## Scope and architecture

The browser calls one public Express Gateway. The Gateway proxies allow-listed requests to private owner services and
returns safe public responses. Services own their data and communicate through private APIs or events. No service queries
another service's database.

```mermaid
flowchart LR
  Web[React browser] -->|public API and session| Gateway[Express Gateway]
  Gateway --> Identity[Identity]
  Gateway --> Catalog[Catalog]
  Gateway --> Cinema[Cinema]
  Gateway --> Booking[Booking]
  Gateway --> Payments[Payments]
  Gateway --> Retail[Retail]
  Gateway --> Support[Support]
  Identity --> IdentityDB[(Identity PostgreSQL)]
  Catalog --> CatalogDB[(Catalog PostgreSQL)]
  Cinema --> CinemaDB[(Cinema PostgreSQL)]
  Booking --> BookingDB[(Booking PostgreSQL)]
  Payments --> PaymentsDB[(Payments PostgreSQL)]
  Retail --> RetailDB[(Retail PostgreSQL)]
  Support --> SupportDB[(Support PostgreSQL)]
  Catalog --> CatalogMedia[(Catalog media volume)]
  Cinema --> CinemaMedia[(Cinema media volume)]
  Retail --> RetailMedia[(Retail media volume)]
  Gateway -->|signed stream| Catalog
  Gateway -->|signed stream| Cinema
  Gateway -->|signed stream| Retail
```

`compose.backend.yml` defines seven separate PostgreSQL 17 containers with independent databases and named volumes.
Runtime roles are service-scoped. `db-migrate` waits for all seven databases, tracks applied migrations in each database,
and loads development seeds. Host ports 54331–54337 are for local database tools; application services use the private
Compose network. See [Docker database setup](../db/README.md).

## Service ownership

| Service | Owns |
| --- | --- |
| Identity | Password hashes, verification/recovery tokens, server-side sessions, profiles, consent, memberships, roles and Stars ledger. |
| Catalog | Movies, localized genres, credits, editorial content, publication workflow, source attribution and media rights. |
| Cinema | Cities, venues, auditoriums, layouts, schedules, pricing rules and expiring quotes. |
| Booking | Seat inventory, holds, orders, price snapshots, vouchers and reservation events. |
| Payments | Idempotent payment attempts and provider callback/reconciliation data when a provider is approved. |
| Retail | Products, prices, inventory, carts, merchandise orders and fulfilment references. |
| Support | Consent-backed support cases, status history, staff notes, audit and retention. |

The Gateway owns public routing, validation, rate limits, session proxying and response composition. It does not own
domain records or authoritative prices. Cross-service identity references are UUIDs and are validated over APIs/events.

## Authentication and media

Identity hashes passwords with Node scrypt, stores only hashed single-use email tokens, and keeps revocable sessions in
the Identity database. A 12-hour sealed HttpOnly cookie identifies the server-side session. Mutations require a
double-submit CSRF token and an allow-listed Origin. SMTP is required when production email confirmation is enabled.
Guest order access, account export/deletion, staff-role assignment and production session/domain choices remain gated.

Catalog, Cinema and Retail keep private images in separate persistent local volumes. Signed URLs expire within five
minutes. The Gateway proxies bytes only after the owning service validates the signature and, where applicable, checks
current rights metadata. Object paths are constrained to approved buckets and local storage roots.

## Booking, events and payments

Booking serializes seat holds and order creation in its own database. It reads current layouts and quotes from Cinema;
the browser cannot supply prices, currency, seat status or payment results. Mutations use idempotency keys and transaction
boundaries. Events use transactional outboxes; a durable broker and publisher are not yet configured.

Payments records attempts against Booking-owned totals. No payment initiation, charge, redirect, QR code or success
result is enabled until a provider, sandbox, callback signature, settlement and refund rules are approved. Retail orders
remain separate from ticket bookings and have no payment/fulfilment flow yet.

## Data and security rules

- Use synthetic development records. Import only current, source-attributed, owner-approved business data and media.
- Keep database passwords, runtime tokens, SMTP credentials, session keys and media signing keys outside the frontend.
- Give each service only its own runtime database login and private API tokens needed for direct dependencies.
- Validate input at every HTTP boundary, bound list sizes and request bodies, and keep public errors free of SQL, secrets,
  internal URLs and provider payloads.
- Keep logs free of passwords, cookies, auth tokens, personal support content and upstream URLs.
- Define account retention, support retention, backups, restore drills, secret rotation and alert ownership before public
  production traffic.

## Remaining gates

1. Run the Compose stack where Docker is available and validate migration replay, runtime grants and database isolation.
2. Validate SMTP registration, recovery, session revocation and account lifecycle decisions in an approved environment.
3. Approve real content, media rights, schedules, ticket prices, products, stock and consent text before import.
4. Select a durable event broker and prove retries, duplicate/reordered messages, poison handling and replay.
5. Select payment, production hosting, private ingress, secret manager, backups, RPO/RTO, alerts and on-call ownership.
6. Complete public UI/API route acceptance, security review and restore drills before enabling production traffic.

Do not mark release acceptance complete until the required owners approve these gates. Source implementation alone does not
constitute production approval.
