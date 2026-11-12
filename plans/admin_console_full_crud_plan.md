# CineVerse admin console full-management implementation plan

Revision: 2026-10-28. This plan expands the read-only admin slices tracked in [admin_console_implementation_plan.md](admin_console_implementation_plan.md). Phase progress remains tracked in [admin_console_phase_checklist.md](admin_console_phase_checklist.md).

## 1. Goal and meaning of full CRUD

Give authorized staff a complete workflow to create, inspect, revise, and retire the records managed by the current admin pages: Catalog, Cinema, schedules and pricing, Booking offers, CineTag Retail, Support, and Payments.

“Full CRUD” means staff can carry out every domain-approved lifecycle operation through the admin UI. It does not mean a generic database editor or unrestricted hard deletion. Published, referenced, financial, support, and audit records have history and must follow their owning service's transitions. For those records, archive, cancel, supersede, redact, or append a correction where the domain allows it; never rewrite history to imitate a normal update or delete.

The admin UI must continue to use the public Gateway. Each owner service validates permission, input, state transition, version, and audit data. No admin browser code connects directly to a database, media volume, or internal service.

## 2. Current baseline

Current committed admin capabilities include:

| Area | Current capability | Full-management work remaining |
| --- | --- | --- |
| Catalog movies and editorial | Permissioned list/detail, draft create/edit, genre/credit relations, lifecycle commands, version history/comparison, audit history | Owner acceptance and hosted validation |
| Catalog media | Private movie/editorial upload, server-verified dimensions, rights metadata, draft replacement/unlink, private preview, rights review/expiry commands, and link/rights audit history | Owner-approved cleanup retention and hosted validation |
| Cinema venues | Permissioned read-only details for venues, contacts, facilities, auditoriums, and layout history | City/venue/contact/facility/auditorium authoring, layout editing/versioning, media workflow |
| Schedules and ticket pricing | Permissioned schedule/detail and pricing-rule reads | Schedule and ticket-class authoring, safe sales-state commands, price drafts, conflict checks, preview, publication |
| Booking offers | Read-only currently valid concessions and active promotions | Draft versions, validation, preview, publication/archive, approval and audit |
| CineTag Retail | Platform-admin-only published product, current price, and stock reads | Product/variant/price/media workflows, inventory movement ledger and adjustment commands, approved fulfillment |
| Support | Case queue/detail, status changes, append-only staff notes | Complete retention/privacy workflow and any owner-approved contact reveal; case body and notes remain immutable |
| Payments | Platform-admin-only redacted attempt reads | Provider-aware review commands only after finance/provider approval; attempts and provider events remain immutable |

Catalog draft and lifecycle commands now exist behind granular permissions. The present implementation does not create or upload records in the other domains. Review, publish, archive, and media-rights permissions remain unassigned by default; Retail and payment permissions currently default to `platform_admin` because their staff-access policy is unresolved. The Support workflow has limited writes, not general case CRUD.

## 3. Domain-safe create, update, and delete rules

| Record type | Create | Update | Delete or retirement |
| --- | --- | --- | --- |
| Movie and editorial content | Create a draft version | Edit only a draft; revise a published item by creating a new version | Archive/unpublish through the service; hard-delete only an unreferenced draft if the owner explicitly allows it |
| Media assets | Upload to a private bucket and register metadata | Change metadata or links only while the owning content is a draft; rights verification is a separate permission | Remove an unlinked draft asset under retention rules; never remove a file referenced by published content without an approved replacement/retirement flow |
| City, venue, contacts, facilities | Create draft records | Edit drafts; use versioned edits for records referenced by active schedules | Archive records only when dependent records and schedules allow it; no cascading deletion |
| Auditorium and seat layout | Create an auditorium or a new draft layout version | Edit a draft layout; published layout versions are immutable | Replace by publishing a new version; retain any layout referenced by a session, hold, or sold seat |
| Schedule and ticket class | Create a draft session/class | Revise only if the current state and sales activity permit it | Close/cancel with a reason and state check; do not delete sessions referenced by quotes, holds, orders, or payments |
| Ticket, concession, and promotion prices | Create a draft price version | Edit a draft; published terms are immutable | Supersede/archive through a new version or explicit lifecycle command; do not delete published financial terms |
| Retail product and variant | Create a draft product/variant | Edit drafts; publish a new price version for price changes | Archive when no active reservations or references prevent it; preserve all price and inventory history |
| Retail stock | Adjust only with a signed delta command and movement record | No direct quantity edit | No deletion; corrections are compensating movements with a reason and idempotency key |
| Support case | Created through the customer feedback flow | Body/contact and staff notes are immutable; status changes are explicit commands | Apply approved retention/redaction/purge policy; preserve required audit evidence |
| Payment attempt/provider event | Created by payment workflow/provider adapter | No generic edit; state changes only through verified provider/reconciliation commands | No deletion; retain immutable attempt and event history under approved retention |

Every service must reject invalid or stale transitions even when the UI prevents them. “Delete” buttons must not be added where the domain only supports archive, cancel, version replacement, redaction, or an append-only correction.

## 4. Shared mutation foundation

### 4.1 Decisions required before enabling writes

Record the owner and approver for every editable resource, then settle the existing A0 decisions that affect these workflows:

- Which roles may create, edit, review, publish, archive, reveal private data, or run an operational command.
- Whether one person may author and publish each content/pricing type, and which actions require dual control.
- Who may inspect member/order/inventory/payment details and what fields each role can see.
- Media rights verification, accepted image formats/size, malware scanning, and who can approve rights.
- Staff MFA/step-up requirements, break-glass process, session rules, reason-code taxonomy, and audit retention.
- Exact allowed cancellation, fulfillment, inventory correction, reconciliation, and refund commands.

Until these decisions are recorded, keep the related route and control unavailable. Do not infer broader permissions from `platform_admin` or a hidden UI button.

### 4.2 API and data requirements

For each mutation, add or extend the owner-service staff route and shared Zod contract, then expose it through an explicit Gateway BFF route. The Gateway derives the staff actor from the Identity session; the owner service independently verifies the session and exact permission.

Every command must:

1. Require a current staff session, permission, approved Origin, and CSRF proof for state changes.
2. Validate strict input, the current record state, domain constraints, and an optimistic version or expected state.
3. Require an idempotency key for retryable create/transition/adjustment operations; require a reason for high-impact commands.
4. Record actor, permission, request ID, target/version, action, result, and approved reason code in an append-only owner-service audit record.
5. Return a strict, redacted response with `Cache-Control: no-store`; never accept actor, audit, price, total, or stock values as authoritative browser fields.
6. Keep private media private. Upload grants must be short-lived, bucket/path/MIME/size-limited, and bound to a draft record; rights start unverified.

Prefer resource-specific commands such as `submit-for-review`, `publish`, `archive`, `cancel`, `adjust-stock`, or `fulfill`. Do not expose unrestricted `PUT`, generic `PATCH`, or database row deletion for records with domain history.

## 5. Phase plan

Each phase gets its own implementation commit after the owner/API/UI work and phase evidence are reviewable. A phase may deliver read and draft workflows while keeping its higher-risk transitions disabled until their gate is satisfied.

### F0 — Resolve write ownership and policy

**Dependency:** Current A0 plan decisions. **Size:** medium.

1. Create an owner/approver matrix by record type and command.
2. Approve role-to-permission mapping, including separate edit/publish permissions where required.
3. Record dual-control actions, MFA/step-up rules, reasons, audit retention, and data visibility.
4. Approve media rights and upload scanning requirements, plus supported archive/redaction semantics.
5. Record which commands remain disabled because the required provider, owner, or compensation workflow does not exist.

**Gate:** all enabled write actions have an owner, permission, validation rule, audit rule, and rollback/compensation policy. Unresolved actions remain read-only or hidden and rejected by the server.

**Commit:** `docs(admin): approve write policies and owners`.

### F1 — Common staff mutation and form framework

**Dependency:** F0. **Size:** large.

1. Add reusable accessible form controls, dirty-state navigation protection, server validation display, confirmation dialogs, optimistic-version conflict state, and mutation result state.
2. Add a typed admin mutation client that sends credentials, CSRF proof, idempotency keys, and request correlation through Gateway only.
3. Add Identity permissions for create/edit/review/publish/archive actions, and enforce the same permission at Gateway and owner service.
4. Add owner-service audit helpers or append-only audit records where an owner service lacks them; do not log secrets, support bodies, or raw payment fields.
5. Add a permissioned audit timeline to record details without exposing raw before/after payloads.

**Gate:** unauthorized calls fail at the service boundary; retries do not duplicate a command; stale versions return a conflict with no partial write; all accepted commands have an audit record.

**Commit:** `feat(admin): add secure mutation foundation`.

### F2 — Catalog content and film CRUD

**Dependency:** F1 and approved Catalog author/reviewer policy. **Size:** large.

1. Add staff APIs for movie drafts, localized editorial records, genres, credits, shelves, and ordered shelf membership.
2. Support create, edit, validate, submit-for-review, request-changes, publish, create-new-version, and archive commands using Catalog's existing lifecycle rules.
3. Add duplicate slug/locale/version checks, relationship validation, release/age-rating validation, required-field checks, and optimistic version checks.
4. Build movie and editorial forms with draft save, preview, review status, version history/diff, publish confirmation, and archive flow.
5. Make hard delete available only for unreferenced drafts if approved; never delete a published version or silently replace a published record.

**Gate:** public reads continue to return only the current published version; a draft cannot become public without an authorized publish command; every transition is auditable.

**Commit:** `feat(admin-catalog): create and publish content versions`.

### F3 — Catalog image upload and rights management

**Dependency:** F2 and approved media policy. **Size:** large.

1. Add private Storage upload grants restricted to Catalog's approved bucket, draft record path, MIME types, file size, and short expiry.
2. Add metadata registration for alt text, dimensions, rights owner, license/reference, effective dates, and verification state.
3. Add review/approve/reject/expire rights commands with distinct permissions where policy requires separation.
4. Add image preview, progress, replacement, unlink, rights warnings, and draft-only media selection to movie/editorial forms.
5. Ensure unverified or expired media is never signed for public display; cleanup only abandoned, unlinked draft uploads under the approved retention rule.

**Gate:** direct public bucket access remains blocked; expired/rejected rights cannot publish; upload grants cannot write outside the authorized draft path.

**Commit:** `feat(admin-catalog): upload and review media rights`.

### F4 — Cinema directory and auditorium CRUD

**Dependency:** F1 and approved Cinema ownership. **Size:** large.

1. Add draft APIs for cities, venues, contacts, facilities, auditoriums, and gallery metadata.
2. Add field-level validation for slugs/codes, timezone, required contacts, valid city references, and dependent schedule state.
3. Add an auditorium layout editor for draft versions with seat coordinates/groups, accessible seating labels, capacity preview, and diff from the active version.
4. Add publish/replace/archive commands. Published layout versions remain immutable and cannot be retired while any session, hold, sold seat, or order references them.
5. Add private venue-media upload/rights flow using the same upload safety requirements as Catalog.

**Gate:** no venue can publish with invalid parent references; seat count and layout schema pass server validation; referenced layout history is retained.

**Commit:** `feat(admin-cinema): manage venues and layouts`.

### F5 — Schedule, ticket class, and pricing CRUD

**Dependency:** F4 and approved scheduling/finance policy. **Size:** large.

1. Add create/revise APIs for sessions, ticket classes, and draft pricing rules.
2. Add server validation for timezone, local date/time, future start, end-after-start, auditorium/layout relation, duplicate schedules, ticket class, price currency, and effective intervals.
3. Add an overlap/conflict preview and a server-side checkout-equivalent price preview; never calculate an authoritative quote in React.
4. Add approved close/cancel/reopen state commands with expected-state and sold/held-seat checks.
5. Add separate price review/publish permissions or dual approval if F0 requires it; publish as a new immutable version and retain old rule history.

**Gate:** past sessions cannot become bookable; invalid or ambiguous rules cannot publish; schedule and pricing responses match Cinema checkout selection.

**Commit:** `feat(admin-cinema): manage schedules and pricing`.

### F6 — Booking concessions and promotions CRUD

**Dependency:** F1, F5, and approved Finance/Booking policy. **Size:** large.

1. Add draft create/edit APIs for concession price versions and promotion terms.
2. Validate amount precision/currency, validity window, source owner/reference, promotion cap, eligibility, and funding owner.
3. Keep voucher codes out of reads: accept a code once through a safe write flow and store only its hash. Never return the code hash to the browser.
4. Add draft preview, review, publish, supersede, and archive actions; published campaign terms are immutable.
5. Add order lookup only if the approved roles may view member orders. Keep cancellation/recovery as separate idempotent commands with reason and strict state preconditions.

**Gate:** promotion caps cannot be bypassed; published terms cannot be edited in place; member/order details are denied to unapproved roles; all changes are audited.

**Commit:** `feat(admin-booking): manage offers and approved order actions`.

### F7 — Retail catalog, price, inventory, and fulfillment CRUD

**Dependency:** F1, F0 Retail role, and approved stock/order policy. **Size:** large.

1. Add product/variant draft APIs, category assignment, localized fields if supported, and private product-media rights workflow.
2. Add immutable price versions with draft, preview, review, publish, supersede, and archive flows.
3. Add the append-only inventory movement table with before/after values, delta, source, actor, reason code, idempotency key, and timestamp.
4. Implement an atomic stock-adjustment command that locks inventory, protects reserved quantity, prevents negative stock, and returns the movement record.
5. Add order search/fulfillment only after Retail and Payments owners approve team visibility, allowed transitions, and payment-state preconditions.

**Gate:** no direct quantity edit exists; a repeated idempotency key applies one movement; adjustment cannot oversell; published product/price history and order lines remain immutable.

**Commit:** `feat(admin-retail): manage products prices and stock`.

### F8 — Support lifecycle and retention controls

**Dependency:** F0 Support retention/PII decision. **Size:** medium.

1. Keep customer-submitted case body and consent event immutable. Do not add arbitrary case edit/delete controls.
2. Add permissioned contact reveal only if the support policy approves it; record the reveal event and keep values out of logs.
3. Add retention/purge outcomes and approved redaction/purge commands without deleting required audit evidence.
4. Keep staff notes append-only; allow status transitions only through the current audited command.

**Gate:** role-specific case access is enforced server-side; retention and privacy requests leave the required audit evidence; normal staff cannot rewrite customer submissions.

**Commit:** `feat(admin-support): complete retention and privacy workflow`.

### F9 — Payment review and provider operations

**Dependency:** F0 Finance approval and a contracted provider/sandbox. **Size:** large.

1. Expand the current redacted attempt view only for fields and roles approved by Finance; never show raw event payloads, signatures, PAN/CVV, or secrets.
2. Add provider-event and reconciliation summaries from the Payments owner API with redacted reason categories and immutable history.
3. Add retry/refund/reconciliation commands only after provider signature/replay rules, late-success handling, settlement currency, compensation, audit, and dual-control rules are accepted.
4. Make every command provider-aware, idempotent, state-checked, reasoned, and traceable to an immutable Payments event.

**Gate:** no command can fabricate success, rewrite a provider event, duplicate a refund, or bypass late-success reconciliation. Without a provider approval, this phase remains read-only.

**Commit:** `feat(admin-payments): add approved reconciliation actions`.

### F10 — Acceptance, rollout, and operator runbooks

**Dependency:** All enabled phases. **Size:** large.

1. Test allowed and denied roles at both Gateway and owner-service boundaries, including expired sessions, revoked roles, CSRF, Origin, stale versions, retries, and partial failures.
2. Validate all record transitions, media access, publication, pricing previews, stock adjustments, retention actions, and immutable financial history.
3. Review keyboard/screen-reader/responsive behavior and compare each screen with the existing CineVerse design system.
4. Review audit completeness, PII redaction, cache headers, error messages, service tokens, private Storage policies, and browser bundles.
5. Write staff onboarding/offboarding, content publication, media rights, scheduling/pricing, stock correction, support retention, payment incident, and break-glass runbooks.
6. Record development integration evidence and owner acceptance. Keep production rollout as a separate go/no-go.

**Gate:** all enabled actions have positive/negative permission evidence and audit evidence; no unresolved high-risk policy is enabled; owners accept the operational process.

**Commit:** `feat(admin): complete management acceptance`.

## 6. Required permission families

Start from the current permission schema and add narrowly scoped write permissions only when the matching workflow is approved:

| Domain | Read | Write/lifecycle permissions |
| --- | --- | --- |
| Catalog | `catalog.content.read` | `catalog.content.edit`, `catalog.content.review`, `catalog.content.publish`, `catalog.content.archive`, `catalog.media.upload`, `catalog.media.rights` |
| Cinema | `cinema.venues.read`, `cinema.sessions.read`, `cinema.pricing.read` | `cinema.venues.manage`, `cinema.layouts.manage`, `cinema.sessions.manage`, `cinema.pricing.manage`, `cinema.pricing.publish` |
| Booking | `booking.offers.read`; `booking.orders.read` only by approved role | `booking.offers.edit`, `booking.offers.publish`, `booking.orders.cancel` only by approved role |
| Retail | `retail.catalog.read`; `retail.orders.read` only by approved role | `retail.products.edit`, `retail.products.publish`, `retail.inventory.adjust`, `retail.orders.fulfill` only by approved role |
| Support | `support.cases.read` | Existing `support.cases.manage`, `support.cases.notes`; add `support.cases.contact_reveal` only if approved |
| Payments | `payments.reconciliation.read` | No permission until a provider and command policy are approved; then separate retry/refund permissions |

Permission names are proposals. Confirm them in F0 before adding them to contracts and Identity's role map. Granting a read permission must not imply a write permission.

## 7. Acceptance checklist

- [ ] Every current admin page has only the approved create/edit/lifecycle actions for its domain.
- [ ] Each mutation has a strict owner-service API and an explicit Gateway route; the browser never uses direct SQL or database credentials.
- [ ] Create/edit screens use server validation, optimistic versions, CSRF/Origin checks, and idempotency where retryable.
- [ ] Archive/version/cancel/redact behavior replaces hard deletion wherever history or references exist.
- [ ] Media uploads remain private until rights are verified and the containing record is publishable.
- [ ] All privileged changes record verified actor, permission, request ID, result, reason where required, and immutable audit evidence.
- [ ] Role-negative behavior is enforced at Gateway and owner-service boundaries.
- [ ] Loading, empty, validation, conflict, forbidden, stale, and unavailable states are distinct and accessible.
- [ ] Existing read-only pages continue to work, and public consumer flows remain unchanged.
- [ ] Development integration and owner approval are recorded before any production access is enabled.

## 8. Decisions that keep CRUD disabled

The following must be resolved before their matching phase can enable mutations: writer/publisher separation; Catalog and media-rights owners; Cinema layout and price approvers; which teams can view orders, member data, support contacts, inventory, or payment reconciliation; approved reason codes and dual-control thresholds; Retail stock source and fulfillment responsibility; payment provider/refund/late-success policy; audit retention; and break-glass staff provisioning.

Until approved, keep the existing read-only view or limited Support actions. Do not create temporary broad permissions to make a page appear complete.
