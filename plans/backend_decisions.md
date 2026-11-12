# Backend implementation decisions

The local backend uses Docker Compose and seven independent PostgreSQL containers. These are development defaults,
not approval to import live customer or commercial data or to launch publicly.

## Adopted

| Area | Decision |
| --- | --- |
| Runtime | Node 22, TypeScript strict mode, Express 5 and npm workspaces. |
| Service boundaries | Public Gateway plus Identity, Catalog, Cinema, Booking, Payments, Retail and Support. Each data owner has its own database container, database, runtime login and migrations. |
| Browser access | Browser business requests use the public Gateway only. Internal service addresses, tokens and database URLs stay server-side. |
| Identity | Identity stores scrypt password hashes, verification/recovery token hashes and revocable sessions in its own database. Session cookies are sealed, HttpOnly and CSRF protected. Email delivery uses configured SMTP. |
| Media | Catalog, Cinema and Retail store private media in separate persistent Docker volumes. Services return short-lived signed URLs; Gateway streams media after the owning service validates the signature. |
| Database setup | Compose starts PostgreSQL 17 containers on host ports 54331–54337. Owner roles apply migrations; runtime roles receive service-scoped grants. See [Docker database setup](../db/README.md). |
| Cross-service data | Services exchange data through private APIs and events. They do not query another service's database or depend on cross-database foreign keys. |
| Events | Domain changes use transactional outboxes. A durable broker remains unselected and must be approved before publishers are enabled. |
| Payments | No payment provider is selected or activated. Payment initiation stays unavailable until contracts, sandbox instructions and settlement/refund rules are approved. |
| Data | Development records are synthetic. Imports require an owner, current source attribution and rights review. |
| Hosting | Docker Compose is the local deployment. No production cloud, network, domains or public endpoint has been selected. |

## Open decisions

- Approve authoritative movie, editorial, cinema, schedule, price, product and stock sources before importing records.
- Approve SMTP sender/provider, account retention/export/deletion behavior, consent wording and production session/domain settings.
- Approve voucher funding, Stars conversion/accounting, guest ticket retrieval and commerce fulfilment rules.
- Select a payment provider and define signed callbacks, settlement, refund and late-success handling.
- Select production hosting, private networking, secret storage, backup/restore objectives, alert routing and on-call ownership.
- Select a durable event broker and prove replay, duplicate handling, poison-message behavior and delivery monitoring.

The framework can run locally without those product/provider decisions. Features remain fail-closed where required data or
approval is missing.
