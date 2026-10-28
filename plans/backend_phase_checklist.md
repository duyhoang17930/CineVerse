# CineVerse backend implementation phase checklist

Tracks [backend_implementation_plan.md](backend_implementation_plan.md). P0-P15 are planned; no backend implementation phase is accepted here. The UI remains on fixtures until adapter cutover. Production payment and launch require separate operational go/no-go.

## Phase gates

| Phase | Scope                                          | Status                                                             | Evidence / commit              |
| ----- | ---------------------------------------------- | ------------------------------------------------------------------ | ------------------------------ |
| P0    | Decisions, data authority and inventory        | Complete: technical defaults recorded; owner approvals remain open | 589b5bd / backend_decisions.md |
| P1    | Express workspace and service foundation       | Complete; Docker daemon unavailable for image build                | See P1 evidence / phase commit |
| P2    | Supabase topology, migrations and access       | Planned                                                            | Pending                        |
| P3    | Identity, sessions and membership              | Planned                                                            | Pending                        |
| P4    | Catalog, editorial and media APIs              | Planned                                                            | Pending                        |
| P5    | Cinema, schedules, auditorium and pricing      | Planned                                                            | Pending                        |
| P6    | Atomic seat inventory and holds                | Planned                                                            | Pending                        |
| P7    | Booking orders, concessions and quotes         | Planned                                                            | Pending                        |
| P8    | Promotion claims and Stars accounting          | Planned                                                            | Pending                        |
| P9    | Payment attempts, callbacks and reconciliation | Planned                                                            | Pending                        |
| P10   | CineTag commerce                               | Planned                                                            | Pending                        |
| P11   | Support submissions                            | Planned                                                            | Pending                        |
| P12   | Public gateway and frontend cutover            | Planned                                                            | Pending                        |
| P13   | Outbox, broker and saga                        | Planned                                                            | Pending                        |
| P14   | Security, operations and deployment readiness  | Planned                                                            | Pending                        |
| P15   | End-to-end acceptance and launch readiness     | Planned                                                            | Pending                        |

## Delivery checklist

- [ ] P0: Assign service/data owners and authoritative source owners.
- [ ] P0: Resolve guest flow, session/CSRF, topology, broker, deployment, payment/refund, privacy and SLO.
- [x] P1: Add Express workspaces while preserving frontend commands.
- [x] P1: Standardize config, errors, logging, health, containers and contracts.
- [ ] P2: Create service-owned Supabase projects/schemas, migrations and least-privilege roles.
- [ ] P2: Verify RLS/grants, Storage and non-production restore.
- [ ] P3: Complete Supabase Auth, BFF session, profile and member ledger.
- [ ] P4: Publish reviewed catalog/content APIs, rights and pagination.
- [ ] P5: Publish venue, auditorium, schedule and expiring quote APIs.
- [ ] P6: Prove atomic holds, expiry, release, idempotency and contention.
- [ ] P7: Create server-priced order snapshots and safe retries.
- [ ] P8: Prove voucher caps and Stars reserve/capture/release.
- [ ] P9: Certify sandbox callback, late payment, retry, refund and reconciliation.
- [ ] P10: Add verified products, cart ownership, stock and separate order.
- [ ] P11: Add durable feedback, staff access, anti-abuse and retention.
- [ ] P12: Connect UI only through BFF; no browser access to internal hosts/business tables.
- [ ] P13: Prove outbox, deduplicated consumers and restart-safe saga.
- [ ] P14: Complete security review, restore, alerts, runbooks, migrations and release automation.
- [ ] P15: Complete synthetic end-to-end, concurrency, failure and UI acceptance.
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

- [ ] P0-P15 complete with implementation commit and evidence.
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
