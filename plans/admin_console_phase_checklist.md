# CineVerse admin console implementation checklist

Tracks [admin_console_implementation_plan.md](admin_console_implementation_plan.md). This file is a planning baseline; no admin implementation or staff access has been created.

## Phase gates

| Phase | Scope | Status | Evidence / commit |
| --- | --- | --- | --- |
| A0 | Administration scope, owners, access policy | Planned | Open owner decisions |
| A1 | Staff authorization and admin API foundation | Planned | Not started |
| A2 | Admin shell, session UX, reusable data screens | Planned | Not started |
| A3 | Catalog, editorial, media administration | Planned | Not started |
| A4 | Cinema and auditorium administration | Planned | Not started |
| A5 | Scheduling and ticket pricing | Planned | Not started |
| A6 | Concessions, promotions, booking operations | Planned | Not started |
| A7 | CineTag products, inventory, fulfillment | Planned | Not started |
| A8 | Support case operations | Planned | Not started |
| A9 | Member operations and staff access | Planned | Not started |
| A10 | Payment review, audit search, operations | Planned | Not started |
| A11 | Acceptance, security review, release readiness | Planned | Not started |

## Delivery checklist

- [ ] A0: Approve service/data owners, role matrix, staff MFA, bootstrap and break-glass process.
- [ ] A0: Define member PII access, audit retention, dual control and safe operational commands.
- [ ] A1: Extend Identity permissions and add server-derived staff actor context.
- [ ] A1: Add Gateway admin routes and owner-service staff APIs with negative authorization coverage.
- [ ] A1: Add audited role assignment/revocation and last-admin protection.
- [ ] A2: Add /admin shell and permission-aware navigation without changing public routes.
- [ ] A2: Add strict admin API client, common tables/forms/states and accessible interactions.
- [ ] A3: Add Catalog authoring, review/publish/version and private media-rights workflow.
- [ ] A4: Add city/venue/auditorium/layout management and validation.
- [ ] A5: Add schedule, ticket class, pricing rule and server-side preview workflows.
- [ ] A6: Add concession/promotion editing and safe, read-only-default order support.
- [ ] A7: Add Retail authoring, inventory movement schema, adjustment command and fulfillment workflow.
- [ ] A8: Expose Support staff routes through Gateway and add case workspace with PII controls.
- [ ] A9: Add restricted member/Stars operations and dual-controlled staff access UI.
- [ ] A10: Add payment review, audit search and partial-failure-safe overview.
- [ ] A11: Verify all role boundaries, state transitions, redaction, accessibility, and service isolation.
- [ ] A11: Complete runbooks, hosted development evidence, owner approvals and separate launch decision.

## Cross-phase invariants

- [ ] Admin UI never connects directly to Supabase or an internal service.
- [ ] The server validates permissions for reads and writes; hidden buttons are not an access control.
- [ ] Published, financial, audit, and ledger history is immutable and corrected through domain commands.
- [ ] Every privileged action records a verified actor and owner-service audit event.
- [ ] No staff credentials, service tokens, provider secrets, customer passwords, or raw payment payloads reach the browser.
- [ ] Unapproved media remains private and unverified; production data is not imported from UI captures.
