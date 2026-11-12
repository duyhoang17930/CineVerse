# CineVerse backend implementation status

Tracks the active backend described in [backend_implementation_plan.md](backend_implementation_plan.md). Fixture UI is
development-only; API mode uses the public Gateway. Production payment and launch require separate owner approval.

## Phase status

| Phase | Scope | Status |
| --- | --- | --- |
| P0 | Decisions, data authority and inventory | Technical defaults recorded; owner approvals remain open. |
| P1 | Express workspace and service foundation | Source complete; container runtime validation remains pending. |
| P2 | Seven Docker PostgreSQL databases and migrations | Source complete; Docker migration/runtime checks remain pending. |
| P3 | Identity, sessions and membership | Local Identity auth implementation complete; SMTP and account lifecycle decisions remain open. |
| P4 | Catalog, editorial and media APIs | Source complete; authoritative content and rights approval remain open. |
| P5 | Cinema, schedules, auditorium and pricing | Source complete; venue/schedule/price source approval remains open. |
| P6 | Atomic seat inventory and holds | Source complete; concurrency acceptance remains pending. |
| P7 | Booking orders, concessions and quotes | Source complete; approved price data and expiry acceptance remain pending. |
| P8 | Promotion claims and Stars accounting | Source complete; funding, conversion and accounting approval remain pending. |
| P9 | Payment attempts and reconciliation | Attempt scaffold complete; provider and sandbox approval remain pending. |
| P10 | CineTag commerce | Source complete; product, stock and fulfilment approval remain pending. |
| P11 | Support submissions | Source complete; consent and staff-role approval remain pending. |
| P12 | Public Gateway and frontend cutover | Source integration implemented; route and visual acceptance remain pending. |
| P13 | Outbox, broker and saga | Relay/inbox foundation complete; broker and saga wiring remain pending. |
| P14 | Security, operations and deployment readiness | Source implemented; deployment and owner gates remain pending. |
| P15 | End-to-end acceptance and launch readiness | Acceptance packet exists; environment acceptance remains pending. |

## Current infrastructure

- `compose.backend.yml` declares seven PostgreSQL containers with separate databases and named data volumes.
- Each service receives its own runtime database login. The one-shot migration container waits for healthy databases and
  records applied migrations per database.
- Identity owns password hashes, verification/recovery tokens and sessions. SMTP can be configured for email delivery.
- Catalog, Cinema and Retail media use separate persistent volumes and short-lived signed Gateway URLs.
- Only Gateway is exposed as an application port. The seven database ports are published for local development tools.
- Existing users and previously stored remote media are not automatically imported.

## Remaining acceptance work

- [ ] Run Compose where Docker is available; verify all seven databases, migrations, repeat startup and runtime grants.
- [ ] Verify password registration, email confirmation, recovery, session revocation and SMTP in an approved environment.
- [ ] Approve and import current catalog, venue, schedule, pricing, product, inventory and media records.
- [ ] Prove concurrent seat, voucher, Stars and stock operations cannot double-apply or oversell.
- [ ] Select a durable event broker and verify retry, replay, duplicate and poison-message handling.
- [ ] Select a payment provider and certify callbacks, settlement, refund and late-success behavior.
- [ ] Configure production hosting, secrets, backups, restore objectives, shared rate limits, alerts and on-call ownership.
- [ ] Complete public UI/API acceptance and collect product/security/operations sign-off before launch.

See [backend decisions](backend_decisions.md), [implementation plan](backend_implementation_plan.md), the
[deployment runbook](../ops/runbooks/deployment-and-recovery.md), and [P15 release readiness](backend_p15_release_readiness.md).
