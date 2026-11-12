# CineVerse admin console implementation checklist

Tracks [admin_console_implementation_plan.md](admin_console_implementation_plan.md). Implementation is underway. Completed checklist items describe only the current committed slices; they do not indicate that a phase is fully accepted.

Tracks [admin_console_full_crud_plan.md](admin_console_full_crud_plan.md) for the full-management work:

| Phase | Status | Current evidence |
| --- | --- | --- |
| F0 | Pending owner decisions | Write owners, publish separation, PII visibility, audit retention, media rights, and operational command policies remain open. |
| F1 | Foundation complete | Gateway-only mutation client, shared form/error/conflict states, transaction-local actor/request context, audit timeline presentation, and default-deny CRUD permissions. |
| F2 | Complete | Movie/editorial draft CRUD, lifecycle commands, version history/comparison, idempotency, optimistic conflicts, and audit events are wired through Gateway and Catalog. Review/publish/archive stay default-deny until roles are approved. |
| F3 | Source implemented; phase gate pending | Private uploads, rights metadata/review/expiry, draft replacement/unlink, audit, and private preview are wired. Rights reviewers, cleanup retention, and migration/runtime acceptance remain pending. |
| F4–F10 | Not started | Awaiting domain implementation and relevant owner gates. |

## Phase gates

| Phase | Scope | Status | Evidence / commit |
| --- | --- | --- | --- |
| A0 | Administration scope, owners, access policy | Planned | Open owner decisions |
| A1 | Staff authorization and admin API foundation | In progress | Staff permission discovery via Identity and Gateway session endpoint |
| A2 | Admin shell, session UX, reusable data screens | In progress | API-only /admin shell and session states |
| A3 | Catalog, editorial, media administration | In progress | Draft CRUD and permissioned lifecycle/version workflows are available; private media upload and rights management remain owner-gated |
| A4 | Cinema and auditorium administration | In progress | Permissioned read-only venue detail includes city, contacts, facilities, auditoriums, and layout history |
| A5 | Scheduling and ticket pricing | In progress | Permissioned read-only schedule and pricing rule browsers; authoring and publication remain owner-gated |
| A6 | Concessions, promotions, booking operations | In progress | Permissioned read-only active published offer browser; order access and offer writes remain owner-policy gated |
| A7 | CineTag products, inventory, fulfillment | In progress | Platform-admin-only read-only published product and stock browser; authoring, adjustments, and orders remain gated |
| A8 | Support case operations | Complete | Gateway BFF, queue/detail/status, idempotent notes, contact masking and retention display; commit 5e834db |
| A9 | Member operations and staff access | Planned | Not started |
| A10 | Payment review, audit search, operations | In progress | Platform-admin-only redacted payment-attempt browser; refunds, provider actions, and cross-service audit search remain gated |
| A11 | Acceptance, security review, release readiness | Planned | Not started |

## Delivery checklist

- [ ] A0: Approve service/data owners, role matrix, staff MFA, bootstrap and break-glass process.
- [ ] A0: Define member PII access, audit retention, dual control and safe operational commands.
- [x] A1: Add server-derived staff permission discovery to Identity.
- [x] A1: Add a Gateway session endpoint that forwards only the current sealed session.
- [ ] A1: Add owner-service staff APIs with negative authorization coverage.
- [ ] A1: Add audited role assignment/revocation and last-admin protection.
- [x] A2: Add /admin shell, sign-in, access-denied and permission-aware overview without changing public routes.
- [ ] A2: Add strict admin API client, common tables/forms/states and accessible interactions.
- [ ] A3: Add Catalog authoring, review/publish/version and private media-rights workflow.
- [x] A3: Add bounded, permission-checked movie list/detail reads without signing private media or exposing Catalog writes.
- [x] A3: Add bounded, permission-checked editorial content list/detail reads for articles, policies, FAQs, and services.
- [x] A4: Add bounded, permission-checked venue list/detail reads for city, contact, facility, auditorium, and layout history.
- [x] A5: Add bounded, permission-checked schedule/detail and versioned pricing rule reads without exposing write commands.
- [x] A6: Add bounded, permission-checked reads for currently published concession prices and active promotion terms; omit voucher hashes and keep order details out of scope pending owner policy.
- [x] A7: Add bounded, permission-checked reads for published products, current prices, and stock snapshots; omit private media and keep writes and orders unavailable pending owner policy.
- [x] A10: Add bounded, permission-checked redacted payment-attempt reads; omit order/member/provider references and keep provider actions and audit search unavailable pending owner policy.
- [ ] A4: Add city/venue/auditorium/layout management and validation.
- [ ] A5: Add schedule, ticket class, pricing rule and server-side preview workflows.
- [ ] A6: Add concession/promotion editing and safe, read-only-default order support.
- [ ] A7: Add Retail authoring, inventory movement schema, adjustment command and fulfillment workflow.
- [x] A8: Expose Support staff routes through Gateway and add case workspace with PII controls, audited/idempotent actions and retention visibility.
- [ ] A9: Add restricted member/Stars operations and dual-controlled staff access UI.
- [ ] A10: Add payment review, audit search and partial-failure-safe overview.
- [ ] A11: Verify all role boundaries, state transitions, redaction, accessibility, and service isolation.
- [ ] A11: Complete runbooks, hosted development evidence, owner approvals and separate launch decision.

## Cross-phase invariants

- [x] Admin UI uses the public Gateway only and never connects directly to a database or internal service.
- [ ] The server validates permissions for reads and writes; hidden buttons are not an access control.
- [ ] Published, financial, audit, and ledger history is immutable and corrected through domain commands.
- [ ] Every privileged action records a verified actor and owner-service audit event.
- [ ] No staff credentials, service tokens, provider secrets, customer passwords, or raw payment payloads reach the browser.
- [ ] Unapproved media remains private and unverified; production data is not imported from UI captures.
