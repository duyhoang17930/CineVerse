# P15 release readiness and acceptance packet

## Status

This packet is implemented; target-environment acceptance is pending. The Docker source defines seven service databases, but container startup and migrations still need validation in an environment with Docker available. No approved production data, provider sandbox, broker, hosting target, alert destination, or named approvers are configured, so P15 is not accepted and public production launch remains disabled.

## Acceptance journeys

Use synthetic accounts and data only. Record the project reference/environment, commit SHA, operator, timestamp, evidence links, result, and defect IDs for each journey. Never store credentials, session cookies, payment data, or real customer information in evidence.

| Area                  | Public Gateway flow                                                                                                           | Acceptance evidence                                                                                                                                                 |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Identity and account  | Register, verify, log in, recover/update password, refresh/read session, edit profile, read membership, save consent, log out | SMTP delivery; session/CSRF behavior; revocation and consent records                                                                                                 |
| Catalog and editorial | List/search movies, open movie/shelf/content detail, follow pagination and cache revision                                     | Owner-approved synthetic catalog/content; published-only access; rights-gated media; empty, stale, invalid-cursor and unavailable states                            |
| Cinema                | List cities/venues, read venue/session/layout, request and read server-priced quote                                           | Approved synthetic schedule/layout/prices; quote expiry/version; inaccessible/private layout handling                                                               |
| Booking               | Read seats, place/replay/release/expire hold, quote checkout, create/read/cancel order                                        | Two competing clients cannot hold the same seat; safe retries; expiry and cancellation release inventory; order totals come from owner APIs                         |
| Offers and Stars      | Apply a campaign and reserve/capture/release Stars through checkout                                                           | Campaign caps cannot be exceeded; Stars ledger balance and state transitions are correct and idempotent                                                             |
| Payments              | Create/read attempt and process success, failure, duplicate, late callback and reconciliation paths                           | Contracted provider sandbox; signed callback verification; late/duplicate outcomes; refund/reconciliation owner approval. Keep initiation disabled until certified. |
| CineTag               | Browse products, add/update/remove cart items, create/read/cancel order                                                       | Approved synthetic variants/prices; competing stock reservations cannot oversell; expiry/cancel restores stock; separate retail and booking orders                  |
| Support and staff     | Submit consented feedback; list/read/update case and add private staff note                                                   | Approved consent version; email throttle and retention; missing/invalid session denied; role mapping, actor audit and PII access verified                           |

Public contracts are enumerated in [gateway/openapi.yaml](../services/gateway/openapi.yaml). The Identity and Support staff APIs are private and are described by their service contracts.

## Cross-cutting acceptance

- Confirm all browser business calls use the Gateway BFF; no database credential, domain token, database URL, or private hostname appears in built frontend assets or browser network requests.
- Confirm saved UI references in `requirements/ui_html` still map through `tests/fixtures/reference-routes.json`; review all 55 routes at 1440px and 390px, then check 768px and 360px adaptations. Capture top, middle, and bottom for long pages.
- For each data-backed view, record empty, loading, error, stale quote, and expired session handling. Do not enable production while screens are still fixture-backed.
- Exercise invalid input, absent authorization, duplicate idempotency key, dependency timeout/unavailability, process restart, pool exhaustion and graceful shutdown.
- Verify Gateway readiness changes when Identity or any domain dependency is unavailable. Confirm liveness remains independent of downstream readiness.
- Verify migration-forward recovery, backup restore, key rotation, service-token rotation, alerts and runbook steps in the selected deployment environment.
- Confirm logs and evidence omit request bodies, contact details, cookies, bearer tokens, staff notes and database URLs.

## Approval record

The accountable people must replace role labels with names and link the approval/evidence before go/no-go.

| Decision                                                                                   | Required owner             | Status / evidence                                            |
| ------------------------------------------------------------------------------------------ | -------------------------- | ------------------------------------------------------------ |
| Production hosting, SMTP sender, database topology and backups                            | Platform owner             | Pending deployment selection                                 |
| Catalog data, media rights, schedules, venue layouts and ticket prices                     | Content / cinema owners    | Pending approved data                                        |
| Privacy, consent text, Support retention and access policy                                 | Privacy / support owners   | Pending approval                                             |
| Voucher caps, Stars conversion and accounting                                              | Commerce / finance owners  | Pending approval and database evidence                       |
| Provider contract, sandbox certification, callback verification, refund and reconciliation | Payments owner             | Pending provider selection; initiation disabled              |
| Durable broker, replay policy and outbox/dead-letter alert ownership                       | Platform / domain owners   | Pending broker selection                                     |
| Hosting, private network, ingress, secret manager, registry and trusted proxy hops         | Platform / security owners | Pending deployment selection                                 |
| SLO, RPO/RTO, alert destination, on-call and incident authority                            | Operations owner           | Pending named owners                                         |
| Staff accounts, role approvals and audit review                                            | Security / service owners  | Pending named operators and access drill                     |
| UI/API route cutover and visual acceptance                                                 | Product / frontend owner   | Source integration implemented; target environment review pending |

## Stop conditions

Do not stage or launch if any of these conditions is true:

- Migration/grant review, backup restore or service isolation has not been accepted in the target environment.
- A critical or high severity defect has no named owner, or any seat/stock/Stars/payment path can apply twice or over-allocate.
- Production pages are fixture-backed, send business requests directly to service databases, or lack required API failure states.
- A payment provider, broker, consent policy, data rights, retention policy, secret manager, ingress or alert/on-call owner is unapproved.
- Staff access is not least-privilege, role changes lack actor/reason audit, or support PII is exposed in logs/evidence.
- Migration, recovery, disable switches, rollback/forward-fix and operational response are not demonstrated in the target environment.

## Evidence record template

```text
Environment and Compose project / image references:
Commit SHA and image digests:
Journey / route group:
Synthetic data identifiers:
Operator and timestamp:
Steps and expected result:
Observed result:
Screenshots / logs / dashboard links (redacted):
Defects and owners:
Approver name and decision:
```

## Release decision

P15 status remains **pending** until the acceptance journeys and cross-cutting checks have evidence, named owners have signed the approval record, and the independent operational go/no-go is documented. Payment remains independently disabled until provider certification is recorded. Source build/format checks alone do not constitute launch acceptance.
