# CineVerse admin console implementation plan

Revision: 2026-10-28. This plan builds on the completed public UI and the source implementation in [backend_implementation_plan.md](backend_implementation_plan.md). Progress is tracked in [admin_console_phase_checklist.md](admin_console_phase_checklist.md). The page-by-page write workflows are detailed in [admin_console_full_crud_plan.md](admin_console_full_crud_plan.md).

## 1. Product and scope

Build a private staff console at /admin for managing CineVerse business records through the existing React app and public Express gateway. Staff can find records, inspect their current state, make only permissioned changes, and review the audit history. The console covers the data-owning services in the backend plan: Identity, Catalog, Cinema, Booking, Payments, CineTag Retail, and Support.

“Manage all” means one staff interface across these supported domains. It does not mean unrestricted SQL access or permission to rewrite every database row. Each service continues to own its data, transitions, validation, and audit trail. The console must use the service's staff API for reads and writes.

The admin console is separate from the consumer CineVerse experience. Reuse the repository's brand tokens and accessible components, but use a staff-focused layout with persistent navigation, dense tables, record detail views, edit forms, and clear workflow states. It must never use fixture fallback for staff or customer data.

### In scope

- Role-aware navigation, staff session status, a permission-aware overview, and a searchable audit view.
- Movie, genre, credit, shelf, article, policy, FAQ, service-copy, and media-rights authoring in Catalog.
- City, cinema, contact, facility, auditorium, seat-layout, session, ticket-class, and pricing administration in Cinema.
- Concession prices, promotion campaigns, and read-only booking/order lookup in Booking.
- Product, variant, price-version, stock-adjustment, and permitted fulfillment workflows in Retail.
- Support case triage, status changes, staff notes, and audit history.
- Permissioned member lookup, membership changes, and Stars corrections through append-only operations in Identity.
- Read-only payment attempt and reconciliation views. Any refund or provider operation remains disabled until its policy and provider are approved.
- Service-owned staff APIs, BFF routes, authorization checks, append-only audit events, database constraints, and staff-specific operational documentation.

### Out of scope

- Direct browser access to PostgreSQL, media volumes, Identity internals, service URLs, or service credentials.
- Editing a payment result, provider event, order total, historical quote, consent record, Stars ledger row, or audit row in place.
- Activating payments, issuing refunds, overriding published inventory, or importing captured records as production data without owner approval.
- Recruitment workflows, arbitrary SQL consoles, or general-purpose database table editors.

## 2. Current state and capability inventory

| Area | Current backend capability | Admin work still required |
| --- | --- | --- |
| Identity and staff access | Auth sessions, profiles, membership and Stars data; staff authorization checks for selected permissions; append-only role assignment/revocation audit | Staff role assignment workflow, member/staff admin APIs, expanded permission map, MFA/step-up policy, admin session and permission discovery |
| Catalog and content | Published read APIs, source attribution, draft-to-review-to-publish transitions, media rights checks, and catalog audit tables | Staff list/detail/write APIs, localized forms, review/publish actions, media upload and rights workflow, content audit queries |
| Cinema and scheduling | Published venue/session reads, auditorium layouts, ticket quotes, publication checks, and cinema audit tables | Staff venue/layout/session/pricing APIs, validation previews, publication and cancellation controls, media administration |
| Booking | Seat holds, checkout, concessions, promotions, Stars operations, orders and outbox processing | Staff offer/concession management, safe order lookup, audited permitted cancellation/recovery actions, no raw table editing |
| Payments | Provider-neutral attempts and webhook event persistence; no provider is configured | Read-only attempt/reconciliation view; safe mutation operations only after a provider, refund policy, and finance approval exist |
| CineTag Retail | Public product reads, customer cart and order flow, stock reservation/expiry | Staff product/price APIs, inventory adjustment ledger, stock adjustment controls, permitted fulfillment workflow and audit |
| Support | Staff case list/detail/status/note routes with Identity authorization and read audit | Gateway exposure, console UI, queue filters, PII-safe rendering, retention visibility and action audit |
| Frontend | Public API mode and fixture mode; no admin routes or screens | Admin shell, staff API client, form/list components, permission-aware route handling and page-level UX states |

The current role names include support_agent, content_editor, venue_operator, finance_operator, and platform_admin. Identity currently recognizes support, catalog, cinema, and selected booking permissions. That is a useful foundation, not a complete admin permission system. Do not treat client-side route hiding as authorization.

## 3. Architecture and ownership

    Staff browser
      -> React /admin console
      -> public Express Gateway /api/v1/admin/*
      -> Identity session and permission check
      -> owner service staff API
      -> service-owned schema and service-owned audit

The browser sends the sealed session cookie and CSRF proof to the Gateway. The Gateway derives the actor from the verified session and forwards an authenticated staff context to the owner service. The browser never supplies an authoritative actor ID, role, permission, price, stock count, status transition, or audit identity.

Each service owns its command validation and writes:

| Owner service | Admin resources |
| --- | --- |
| Identity | Staff roles and permission checks; member profile and membership operations; Stars adjustments as append-only compensating entries |
| Catalog | Movies, credits, genres, shelves, editorial content, media metadata, publication and rights workflow |
| Cinema | Cities, venues, facilities, auditoriums, layouts, sessions, ticket classes, pricing and venue media |
| Booking | Concession prices, promotion campaigns, order lookup and approved order-state commands |
| Payments | Attempt and reconciliation reads; provider operations only through explicit provider-aware commands |
| Retail | Products, variants, price versions, stock ledger/adjustment, order lookup and approved fulfillment commands |
| Support | Cases, status, staff notes, read/status/note audit and retention outcomes |

No staff feature may join another service's schema. Cross-service search or summary data is composed by the Gateway from owner APIs. Admin responses are no-store by default; private PII and financial summaries must not enter shared caches.

## 4. Information architecture and screen inventory

### Global shell

- Sign-in/session status, current staff identity, active role summary, logout, and a clear environment badge such as Development.
- Left navigation filtered by authorized permissions: Overview, Content, Cinemas, Schedules and Pricing, Offers and Booking, CineTag, Support, Members, Payments, Staff Access, and Audit.
- Search that is permission-aware and never searches a domain the staff member cannot read.
- Consistent page title, breadcrumbs, action area, pagination, filter reset, loading, empty, stale, forbidden, and service-unavailable states.
- No cached sensitive pages after logout, role revocation, or session expiry.

### Overview

- Counts and work queues for draft/review content, upcoming schedule readiness, stock issues, open support cases, and payment reconciliation.
- Each count links to the permissioned queue that produced it.
- Recent admin actions show actor, action, record, time, and outcome without exposing private before/after payloads.
- No revenue, customer, or service health metric is shown unless its definition and audience are approved.

### Catalog and editorial

- Movie list with title/slug, locale, release status, age rating, score/source, publication status, and updated date.
- Movie form for fields present in the catalog model; genre and credit editors; localized versions; detail preview.
- Editorial lists and forms for article, policy, FAQ, and service content with Markdown preview, effective windows, locale, and publication status.
- Shelf editor with ordered movie selection and duplicate/visibility validation.
- Review queue and version history. Published records are replaced through a new version or archived through the owner workflow, never overwritten in place.
- Media panel for upload, alt text, MIME/size, rights owner, license/reference, start/end dates, verification status, and linked records.

### Cinema operations

- City and venue lists with contacts, facilities, gallery, and current publication state.
- Venue detail form and associated auditorium list.
- Seat-layout editor with coordinate/seat-group preview, physical seat count, immutable published versions, and a comparison view before publishing a replacement.
- Gallery upload and rights panel for private cinema media.

### Schedules and pricing

- Session list by local city date, movie, venue, auditorium, format, sales state, and publication status.
- Session editor validates timezone, start/end, venue/auditorium/layout relation, duplicate schedule conflicts, and future start before publication.
- Safe sales-state actions such as close or cancel; reopening is allowed only when the service's future-session conditions pass.
- Ticket class and pricing-rule editor with effective dates, local times, day-of-week, format, fees, currency, and priority.
- Server-side price preview using the same price-selection function as checkout. The browser never computes or saves an authoritative quote.
- Conflict display for overlapping rules and a version/effective-date history for published pricing.

### Offers, booking, and orders

- Concession price list and versioned edit/publish workflow.
- Promotion campaign form for code, eligibility, amount/cap, time window, and stacking constraints; secrets/hashes are never returned to the browser.
- Booking/order search by permitted reference, with seat hold, order, quote, event, and payment-attempt status timeline.
- Order details are read-only by default. Cancellation, release, or recovery is exposed only as a service-owned command with policy checks, reason, idempotency key, and an audit event.
- No support agent can mark an order paid or edit an amount.

### CineTag

- Product list/detail, category, variants/SKU, price-version, media/rights status, and publication state.
- Inventory screen shows available, reserved, and sold counts with a movement history.
- Stock adjustments require quantity delta, reason code, staff actor, idempotency key, and a second confirmation. Add an append-only inventory movement table before exposing changes.
- Order lookup and fulfillment actions use explicit legal state transitions. Payment status remains owned by Payments.

### Support

- Queue filters for status, date, and reference; bounded result pages and safe search.
- Case detail shows only the contact fields required to handle the request, consent context, status history, and staff notes.
- Status transition and note actions are audited and require a verified support.cases.manage or support.cases.notes permission.
- Apply retention windows and mask contact details when full values are not needed.

### Members and staff access

- Member lookup is restricted, paginated, and field-minimized. No password, Auth token, full consent payload, or provider secret is exposed.
- Membership changes use allowed transition commands with reason and audit. Stars are corrected through append-only ledger adjustments with idempotency and a required reason, never by editing a balance.
- Staff role list, assignment, and revocation show role scope and change history. High-privilege assignment requires a separate authorized actor, reason code, and protection against removing the last recovery administrator.
- Staff access is not self-service. Do not seed a platform_admin account or add a UI shortcut that bypasses Identity authorization.

### Payments and audit

- Payment screen is read-only: order reference, amount/currency snapshot, attempt status, provider name/reference where approved, callback receipt status, and reconciliation reason category.
- Never render raw provider payloads, signatures, PAN/CVV, secrets, or unredacted webhook bodies.
- Refund/reconciliation commands remain disabled until a provider is contracted and finance approves exact retry, refund, late-payment, and compensation rules.
- Audit search filters by actor, service, action, record ID, outcome, and time range; details are fetched from the owner service and redacted there.

## 5. Authorization model

Use permissions for every list, detail, and mutation. Suggested permission keys:

| Permission family | Example actions |
| --- | --- |
| admin.overview.read | Read only the dashboard cards the actor is permitted to see |
| catalog.content.read / catalog.content.edit / catalog.content.publish | View, draft/edit, and publish catalog/editorial versions |
| catalog.media.manage / catalog.media.rights | Upload or link private files; verify or expire rights records |
| cinema.venues.read / cinema.venues.manage / cinema.layouts.manage | Inspect venue facts, contacts, facilities, auditorium/layout history; edit only after owner workflow approval |
| cinema.sessions.read / cinema.sessions.manage / cinema.pricing.read / cinema.pricing.manage | Inspect schedule and published price state; change schedules and versioned ticket price rules only after owner workflow approval |
| booking.concessions.manage / booking.offers.manage / booking.orders.read | Edit concession prices or campaigns; inspect booking orders |
| booking.orders.manage | Invoke only the separately approved cancellation/recovery commands |
| retail.catalog.read / retail.products.manage / retail.inventory.adjust / retail.orders.read / retail.orders.fulfill | Inspect published catalog and stock data; product/price changes, stock ledger operations, order reads and fulfillment |
| support.cases.read / support.cases.manage / support.cases.notes | Existing support-specific capabilities |
| identity.members.read / identity.membership.manage / identity.stars.adjust | Restricted member lookup and audited account/Stars operations |
| identity.staff_roles.manage | Assign/revoke roles through Identity's audited workflow |
| payments.reconciliation.read / payments.reconciliation.manage | Read redacted attempt/reconciliation state; use a provider-aware command only after approval |
| admin.audit.read | Search permitted audit records |

Role mapping defaults to least privilege. Separate content author from publisher where staffing allows; separate stock adjustment from product publishing and payment review from payment operation. Keep platform_admin as a tightly controlled recovery role rather than routine access. Every service validates permission independently through Identity, even when the Gateway has already checked it.

## 6. Cross-cutting requirements

1. Authentication uses the existing Identity sealed-cookie session. Admin route access requires a current session and an Identity permission decision; the React guard only improves navigation.
2. Require CSRF and allow-listed Origin on every mutation. Apply staff MFA or step-up authentication to role changes, media-rights approval, pricing, inventory adjustment, member/Stars changes, and any future payment action.
3. Derive actor ID and permissions server-side. Reject browser-supplied staff IDs, roles, audit fields, ownership IDs, totals, status history, and direct SQL parameters.
4. Extend Identity authorization with typed permission contracts and auditable role provisioning. Define an initial break-glass process before enabling staff access.
5. Keep each API in the owning service. Use strict request schemas, bounded list pagination, response redaction, idempotency keys for retryable mutations, and optimistic version checks for edits.
6. Published catalog, cinema, price, promotion, and product terms remain immutable versions. Expose draft/review/publish/archive transitions rather than general PATCH endpoints.
7. Add domain audit events for every staff mutation, including actor, permission, reason code, record/version, outcome, request ID, and timestamp. Do not store secrets or unnecessary PII in audit JSON.
8. Add the Retail inventory movement ledger and any missing service audit tables before enabling corresponding UI actions.
9. Private Storage upload happens through an authenticated backend-generated, short-lived upload grant limited to an allowed bucket/path/MIME/size. New files default to unverified rights and are not signed for public display.
10. Support graceful partial failure when the overview depends on several services. A failed domain shows an isolated unavailable card; it must not imply zero records.
11. Use typed contracts shared with the Gateway and generated API clients where appropriate. Keep admin routes out of public consumer navigation and search indexing.
12. Security logs redact names, email, phone, support bodies, payment data, cookies, bearer tokens, media grants, and provider payloads.

## 7. Phased delivery

Each phase ends with reviewed contracts/migrations, phase evidence, checklist update, implementation checks, and a separate commit. This planning document authorizes no production deployment, staff provisioning, content import, live price entry, or payment operation.

### A0 — Confirm administration scope, owners, and access policy

**Dependency:** backend source plan and service ownership. **Size:** medium.

1. Confirm staff workflows for Catalog, Cinema, Booking, Payments, Retail, Support, Identity, and audit.
2. Name an accountable owner and approver for each editable record type and media-rights decision.
3. Decide staff MFA/step-up, staff account provisioning, break-glass recovery, session duration, and platform_admin controls.
4. Approve who can search members, inspect support contact details, change membership/Stars, adjust inventory, publish pricing, and run order recovery actions.
5. Define dual control for high-risk actions, allowed reason codes, retention, PII masking, and audit access.
6. Resolve owner policy for order cancellation/refunds, Retail fulfillment, price approval, source attribution, and media verification.

**Deliverables:** role/permission matrix, data/action owner matrix, threat model update, open-decision register. **Gate:** build read-only navigation and staff auth from the recorded defaults; keep high-risk commands disabled until owners decide.

**Commit:** docs(admin): define console scope and staff permissions.

### A1 — Staff authorization and admin API foundation

**Dependency:** A0. **Size:** large.

1. Extend Identity's permission contract and role map for every admin section. Preserve current support permissions and maintain backward compatibility.
2. Add actor/permission context validation for service-to-service admin calls. Do not forward raw browser headers as authority.
3. Add Gateway admin route registration, session/CSRF/Origin enforcement, response redaction, timeout limits, and explicit per-route permission checks.
4. Add service-owned staff route groups and strict schemas. Keep them separate from public routes and internal worker endpoints.
5. Add role assignment/revocation APIs with reason codes, audit event actor validation, last-admin protection, and no self-escalation.
6. Add authorization denial audit/metrics without logging private request bodies.
7. Document bootstrap, role removal, emergency recovery, and staff offboarding.

**Gate:** unauthenticated, expired, CSRF-invalid, wrong-origin, wrong-role, cross-service, forged-actor, and self-escalation attempts fail; allowed requests produce actor-linked audit events.

**Commit:** feat(admin-auth): add permissioned staff API foundation.

### A2 — Admin shell, session UX, and reusable data screens

**Dependency:** A1. **Size:** medium.

1. Add an /admin route group and lazy-loaded AdminApp without changing consumer routes.
2. Build staff layout, sign-out, session-expired handling, environment badge, role-filtered navigation, breadcrumbs, and keyboard-accessible skip/navigation patterns.
3. Add a dedicated admin API client that only calls the public Gateway with credentials included; never use a database client or direct service URLs.
4. Implement reusable table, search/filter, pagination, form, status badge, audit timeline, confirmation dialog, and error/empty/loading components.
5. Disable fixture mode for admin routes. No successful write or staff view may be rendered from mock data.
6. Add a responsive layout for desktop and tablet, WCAG 2.2 AA keyboard/focus/contrast support, and accessible form errors.

**Gate:** public users are denied at both route and API boundaries; staff session expiry clears sensitive state; admin loading/errors do not break the consumer UI.

**Commit:** feat(admin-ui): add staff console shell and shared screens.

### A3 — Catalog, editorial, and media administration

**Dependency:** A1, A2. **Size:** large.

1. Add Catalog staff APIs for bounded list/detail, draft create/edit, locale/genre/credit relations, shelf order, and version history.
2. Implement submit-for-review, request-changes, publish, and archive commands using existing status transitions and audit triggers.
3. Add editorial APIs for articles, policies, FAQs, and service copy with validation for required body, effective dates, locale, and version.
4. Add a private media upload grant endpoint, metadata registration, rights owner/reference/date workflow, alt text, and permitted link/unlink operations on drafts.
5. Ensure approval is a distinct permissioned action and expired/rejected/unverified assets never receive signed URLs.
6. Build record lists, editors, preview, review queue, publish confirmation, version comparison, and media/rights panels.

**Gate:** public APIs only expose current published versions; staff cannot modify an already published version or make unapproved media visible; every transition and rights change has audit evidence.

**Commit:** feat(admin-catalog): manage catalog, content, and media.

### A4 — Cinema and auditorium administration

**Dependency:** A1–A3. **Size:** large.

1. Add Cinema staff APIs for city, venue, contacts, facilities, venue media, auditorium, and draft layout versions.
2. Add validation for published parent references, city timezone, unique codes, physical seat count, and layout schema.
3. Build venue detail forms, contact/facility editors, auditorium inventory, and visual seat-layout editor with group/coordinate preview.
4. Add draft, review, publish, replace-version, and archive actions through owner service transitions.
5. Add media upload and rights workflow for venue gallery assets.

**Gate:** a published venue cannot reference an unpublished city; layout versions are immutable after use by a session; invalid/mismatched seat count cannot publish.

**Commit:** feat(admin-cinema): manage venues and auditorium layouts.

### A5 — Scheduling and ticket pricing

**Dependency:** A4. **Size:** large.

1. Add Cinema staff APIs for session create/revise, close/cancel/reopen, ticket class, and versioned pricing rules.
2. Validate local timezone, future starts, end-after-start, venue/auditorium/layout chain, duplicate schedules, and sales-state transitions.
3. Detect effective date/time/format overlaps and ambiguous price rules before publication.
4. Add a server-generated price preview tied to the same rule selection and version snapshots used by ticket checkout.
5. Build schedule calendar/list, filters, session editor, sales-state action dialog, ticket-class editor, pricing-rule editor, and change history.

**Gate:** staff UI cannot make a past session bookable, introduce an ambiguous quote, or bypass schedule/pricing publication requirements. Quote output agrees with Booking's Cinema API contract.

**Commit:** feat(admin-scheduling): manage sessions and ticket prices.

### A6 — Concessions, promotions, and booking operations

**Dependency:** A1, A5. **Size:** large.

1. Add Booking staff APIs for versioned concession prices and promotion campaigns with business-rule validation. The first implementation slice exposes bounded reads for currently published prices and active campaigns only; draft editing and publication remain owner-gated.
2. Keep voucher hashes, claims, Stars reservations, seat state, and order line snapshots private and immutable.
3. Add permissioned order lookup composed from Booking and Payments owner APIs only after owners approve which teams may view member orders; show state timeline, references, amounts/currency, and safe event summaries.
4. Implement only owner-approved cancellation/recovery commands. Require explicit confirmation, reason, idempotency key, state precondition, and resulting audit event.
5. Build concession/promotions forms, preview, version history, order search/detail, and read-only default controls. Until the A0 owner policy is recorded, expose only active published offer inspection and do not surface member order details.

**Gate:** staff cannot change a total, mark payment success, mutate a hold directly, or exceed promotion caps; retries are idempotent and audited.

**Commit:** feat(admin-booking): manage concessions, offers, and order support.

### A7 — CineTag products, inventory, and fulfillment

**Dependency:** A1, A2. **Size:** large.

1. Add Retail staff APIs for product draft/edit/publish, variants, price versions, and product media. The first slice exposes bounded reads of published products, current prices, and stock snapshots; access remains limited to platform administrators until a Retail staff role is approved.
2. Add a migration for append-only inventory movements with before/after quantities, delta, source, actor, reason code, idempotency key, and timestamp.
3. Implement stock adjustment as an atomic service command that checks nonnegative available stock and reserved quantity; prohibit direct quantity form edits.
4. Add order lookup and explicit fulfillment transition only after Retail/Payments owners approve which teams may inspect customer orders, allowed transitions, and responsibility.
5. Build product/variant forms, price history, stock movement ledger, and order fulfillment queue. Until owner approval, show published records only, omit private media, and keep stock adjustment and order workflows unavailable.

**Gate:** stock corrections cannot oversell or lower inventory below reserved stock; retry does not apply a second adjustment; published product/price history remains immutable.

**Commit:** feat(admin-retail): manage catalog, stock, and fulfillment.

### A8 — Support case operations

**Dependency:** A1, A2. **Size:** medium.

1. Expose existing support staff list/detail/status/note routes through authenticated Gateway BFF routes.
2. Ensure the Gateway derives the actor from the Identity session before forwarding; never trust a browser-supplied staff ID.
3. Add queue filtering, bounded search, case detail, consent context, status actions, note creation, and status/note history.
4. Mask email/phone by default, reveal only when needed for a permissioned support task, and suppress case text from logs.
5. Show retention/purge state and preserve audit history.

**Gate:** support Agent permissions cannot read or mutate other domains; staff reads/status/note operations create their expected audit entries; retention rules remain enforceable.

**Commit:** feat(admin-support): add support case workspace.

### A9 — Member operations and staff access management

**Dependency:** A1–A2 and A0 policy approvals. **Size:** large.

1. Add Identity staff APIs for restricted member search/detail, approved membership transitions, Stars balance view, and append-only Stars correction.
2. Require a reason and idempotency key for membership and Stars commands; corrections append ledger entries and never rewrite historical entries.
3. Add staff role assignment/revocation screens with permission summary, reason code, dual-control checks, and immutable event history.
4. Add high-risk step-up/MFA checks and protect the final recovery administrator from accidental revocation.
5. Build member search, minimized profile view, membership timeline, Stars ledger, staff access list, and assignment/revocation confirmation.

**Gate:** staff cannot access passwords/tokens or unrelated private fields, adjust Stars by editing a balance, grant their own role, or remove all break-glass access.

**Commit:** feat(admin-identity): manage staff access and member support.

### A10 — Payment review, audit search, and operations

**Dependency:** A1, A2, A6–A9. **Size:** large.

1. Add a read-only Payments staff API for attempts and reconciliation status with sensitive provider fields redacted. The first slice omits order/member/provider references and grants access only to platform administrators until payment-review access is approved.
2. Keep provider execution, refund, and settlement actions unavailable until contract, sandbox, signature/replay, finance, and compensation gates are complete.
3. Add audit list/detail APIs by service, actor, action, record, outcome, request ID, and time window, with service-owned reads, after owners approve audit access and retention.
4. Add overview API composed from bounded per-service counts and queues with partial-failure status.
5. Build audit search, safe event detail, operational queue cards, stale-data labels, and partial-unavailability UI. Until owner approval, expose only redacted payment-attempt reads and do not expose cross-service audit or provider actions.

**Gate:** no console action can alter raw payment attempts/events or audit rows; overview failures are explicit and do not show false zeroes; audit search is permissioned and redacted.

**Commit:** feat(admin-ops): add audit and operations views.

### A11 — Acceptance, security review, and release readiness

**Dependency:** A3–A10. **Size:** large.

1. Walk each role through allowed and denied paths, session expiry, role revocation, CSRF, Origin checks, and step-up prompts.
2. Verify every list, detail, mutation, upload, and audit view at the Gateway and owner-service boundary.
3. Validate draft/publication, pricing conflict, seat-layout, inventory adjustment, order transition, support retention, and append-only ledger invariants.
4. Review PII display and redaction, cache headers, error messages, request logs, browser bundles, and source maps.
5. Conduct keyboard-only and screen-reader review, responsive review, and visual review against the established CineVerse design tokens.
6. Write staff onboarding/offboarding, role assignment, content publication, media-rights, pricing, stock correction, support retention, incident, and break-glass runbooks.
7. Confirm a hosted development project exists, apply migrations, verify staff grants/RLS/storage, and record owner acceptance before production rollout.

**Gate:** all permissions and state transitions have positive and negative evidence; no open critical/high security defect; owners accept source and workflow policy; production deployment remains a separate go/no-go.

**Commit:** feat(admin): complete staff console acceptance.

## 8. Definition of done

- A staff member sees only navigation and records allowed by current server-side permissions.
- Every supported domain has its specified list/detail and approved commands, all routed through Gateway and owner service APIs.
- No browser request reaches service-owned databases or internal service hosts.
- Draft/publish/version rules remain enforced; money, seat, inventory, identity, support, and payment records cannot be edited outside their service's safe commands.
- All privileged actions have actor, reason where required, request identity, result, and append-only owner-service audit evidence.
- PII, media rights, payment events, and customer records follow the approved access and retention policy.
- The console clearly distinguishes missing data, empty data, inaccessible data, stale data, and unavailable services.
- Admin keyboard, responsive, contrast, and screen-reader behavior is accepted; public UI journeys continue to work.
- Development integration evidence and operational runbooks are complete. Production access is not enabled until separate owner approval.

## 9. Open decisions to record before implementation

- Which staff authentication methods and MFA/step-up level are required; who may bootstrap the first platform_admin.
- Whether content authoring and publishing require separate people for every content type.
- Which teams may view member contact data, support bodies, orders, inventory, or payment reconciliation details.
- Exact allowed membership, Stars, order cancellation/recovery, Retail fulfillment, and refund commands.
- Dual-control thresholds for price publication, inventory correction, staff role changes, and financial recovery.
- Authoritative data and media-rights owners; upload review and malware scanning requirements.
- Retail stock source and discrepancy process; inventory movement reason taxonomy.
- Audit retention, export, incident response, and privacy request workflow.
- Admin hostname, deployment environment, logging/metrics access, and support on-call owner.

Record decisions and owner approvals before enabling the affected phase. Unresolved high-risk decisions keep that action read-only or disabled rather than creating an unrestricted admin capability.
