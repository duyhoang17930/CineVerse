# Cinema UI implementation phase checklist

This checklist tracks the corrected plan dated 2026-10-27. Existing approximate pages are not accepted merely because they render. P0 documents the audit; P1-P12 are complete; P13-P15 remain pending. Commit after each completed phase as requested.

## Phase gates

| Phase | Scope                                                   | Status                  | Evidence / commit                       |
| ----- | ------------------------------------------------------- | ----------------------- | --------------------------------------- |
| P0    | Correct scope and freeze the audit                      | Audit and plan complete | This planning revision; see git history |
| P1    | Authored React architecture and fixtures                | Complete                | See P1 evidence below and phase commit  |
| P2    | Cinema shell, layouts, and shared controls              | Complete                 | See P2 evidence                        |
| P3    | Cinema homepage and movie shelves                       | Complete                 | See P3 evidence                        |
| P4    | Distinct active and archive movie details               | Complete                 | See P4 evidence                        |
| P5    | Booking selection states                                | Complete                 | See P5 evidence                        |
| P6    | Accurate auditorium and seat-hold UI                    | Complete                 | See P6 evidence                        |
| P7    | Concessions and checkout layout                         | Complete                 | See P7 evidence                        |
| P8    | Payment, ticket confirmation, and MoMo                  | Complete                 | See P8 evidence                        |
| P9    | Cinema galleries, schedules, and price sections         | Complete                 | See P9 evidence                        |
| P10   | Premium experiences and U22                             | Complete                 | See P10 evidence                        |
| P11   | Correct CineTag merchandise categories                  | Complete                 | See P11 evidence                        |
| P12   | Library, editorial, and people                          | Complete                 | See P12 evidence                        |
| P13   | Membership, offers, support, legal, search              | Pending                 | Not yet recorded                        |
| P14   | Isolate ancillary recruitment coverage                  | Pending                 | Not yet recorded                        |
| P15   | Fidelity, accessibility, formatting, and final evidence | Pending                 | Not yet recorded                        |

## Delivery checklist

- [x] P0: Re-read all 55 references, distinguish cinema from ancillary recruitment, audit incorrect data/layouts, document architecture and phases.
- [x] P1: Authored React architecture and fixtures; complete its tasks and acceptance gate in the main plan before committing.
- [x] P2: Cinema shell, layouts, and shared controls; complete its tasks and acceptance gate in the main plan before committing.
- [x] P3: Cinema homepage and movie shelves; complete its tasks and acceptance gate in the main plan before committing.
- [x] P4: Distinct active and archive movie details; complete its tasks and acceptance gate in the main plan before committing.
- [x] P5: Booking selection states; complete its tasks and acceptance gate in the main plan before committing.
- [x] P6: Accurate auditorium and seat-hold UI; complete its tasks and acceptance gate in the main plan before committing.
- [x] P7: Concessions and checkout layout; complete its tasks and acceptance gate in the main plan before committing.
- [x] P8: Payment, ticket confirmation, and MoMo; complete its tasks and acceptance gate in the main plan before committing.
- [x] P9: Cinema galleries, schedules, and price sections; complete its tasks and acceptance gate in the main plan before committing.
- [x] P10: Premium experiences and U22; complete its tasks and acceptance gate in the main plan before committing.
- [x] P11: Correct CineTag merchandise categories; complete its tasks and acceptance gate in the main plan before committing.
- [x] P12: Library, editorial, and people; complete its tasks and acceptance gate in the main plan before committing.
- [ ] P13: Membership, offers, support, legal, search; complete its tasks and acceptance gate in the main plan before committing.
- [ ] P14: Isolate ancillary recruitment coverage; complete its tasks and acceptance gate in the main plan before committing.
- [ ] P15: Fidelity, accessibility, formatting, and final evidence; complete its tasks and acceptance gate in the main plan before committing.

## Required evidence for each implementation phase

- [ ] Confirm source IDs and captured states covered by the phase.
- [ ] Implement authored React components and manually verified typed fixtures; no HTML conversion or reference-index rendering.
- [ ] Compare full-page desktop output against the relevant original references, including below-fold sections.
- [ ] Check mobile/tablet layout, focus order, keyboard controls, accessible names and errors.
- [ ] Exercise meaningful interactions, dependent state resets, empty/unavailable and failure states.
- [ ] Run Prettier and TypeScript/production build; run relevant behavioral tests for changed functionality.
- [ ] Record known source limitations and remaining discrepancies without declaring them complete.
- [ ] Review the diff and commit only the completed phase scope.

## Evidence record template

Copy this block for each completed phase:

```text
Phase:
Source IDs / states:
Components and routes:
Behavior implemented:
Source vs implementation visual checks:
Responsive / accessibility checks:
Commands and results:
Missing source assets or limitations:
Unresolved discrepancies:
Commit:
```

## P1 evidence — 2026-10-28

- Source IDs / states: 6 and 44 (home/shelf order and artwork); 50–54 (booking context, seven concessions, 140,000 VND checkpoint). All 55 mappings retained in test tooling.
- Reuse inventory: retained focus-managed Dialog, local Nunito Sans, Vite's 64 KiB header setting, existing feature pages and the public gateway client. Reuse is not visual acceptance.
- Architecture: pure catalog/booking record types, explicit artwork catalog, hand-authored fixtures, asynchronous service ports/mocks, and public route/layout ownership. No HTML conversion was used to create these records.
- Behavior: `/` now opens cinema home rather than recruitment. Home now-showing and booking movie/concession data use reviewed fixtures. Booking venues are restricted to the two verified Da Nang venues; wider regional/session coverage remains P5/P9 work. Source IDs and captured draft seeding live in `tests/fixtures`, not production routing. HTML-to-fixture and route generation scripts removed.
- Visual review: inspected full-page source/home desktop screenshots at 1440px and home at 390px, saved locally under `artifacts/ui/p1/`. Poster order and aspect ratios checked. Existing hero composition, header/footer, badges, editorial layout, promotion proportions, app section and introduction still differ; P2/P3 remain pending. Source lazy-loaded blank images are not evidence of missing application assets.
- Responsive/accessibility: home overflow checks at 1440/768/390/360; all 55 routes checked at desktop/mobile; existing gallery Escape behavior and booking controls exercised. Complete keyboard/focus and visual shell acceptance remains P2.
- Validation: production TypeScript/Vite build; non-mutating Prettier check; 62 Playwright tests passed, including route ownership, fixture relationships, adapter empty/error/delay states, all 55 references, booking totals/refresh/provider return, cart and hold expiry.
- Limitations: legacy generated content remains only for unmigrated features, including other home tabs/editorial/promotions. Legacy scheduling, seat pricing, storage validation and payment methods still require their scheduled corrective phases. No current commercial claims, real payments or backend changes.
- Commit: `refactor(ui): establish authored cinema feature architecture` (this phase commit; see git history).

## Milestones

- [ ] A: P1-P4 establish the cinema architecture, shell, homepage and movie details.
- [ ] B: P5-P8 complete the captured cinema booking and payment UI journey.
- [ ] C: P9-P13 complete cinemas, premium experiences, CineTag, editorial and support.
- [ ] D: P14-P15 cover the ancillary source and accept all 55 reference states.

## Final acceptance

- [ ] All 55 audit rows have visual and behavioral evidence; shared pages retain distinct captured states.
- [ ] No runtime or build-time HTML-to-app conversion pipeline remains; no generated semantic-document rendering replacement.
- [ ] 24 CineTag products, 7 concessions and 5 captured payment providers are correctly represented.
- [ ] H7 plus Combo 1 Big totals 140,000 VND and survives allowed navigation/refresh.
- [ ] Cinema primary navigation stays cinema-focused; recruitment is isolated.
- [ ] All planned relevant checks pass, code is Prettier formatted, and phase commits exist.
- [ ] Documentation accurately distinguishes local UI simulation from future microservice integration.

[Main plan](ui_implementation_plan.md) | [All reference files](ui_reference_audit.md)

## P2 evidence — 2026-10-28

Shared Brand, cinema footer, keyboard-operated navigation, compact checkout header, editorial two-to-one layout, verified quick-booking selectors, badges, breadcrumb, accordion and quantity controls implemented. Retained the native focus-managed Dialog. Recruitment remains a footer destination. Source 6 full-page comparison and 52 checkout review; screenshots in `artifacts/ui/p2/`. Checked 1440/1280/768/390/360 widths, keyboard menu Enter/Escape, login Escape/focus restoration, compact-header cancellation and preserved total. Two shell tests and production build pass; Prettier check passes. Header logo uses the supplied colour asset and footer uses its inverse. Exact social icon glyphs remain a final fidelity refinement; feature interiors continue in subsequent phases.

Commit: `feat(ui): rebuild cinema navigation layouts and shared controls`.

## P3 evidence — 2026-10-28

Authored homepage and shelves replace all generated-reference imports for these pages. Home includes recovered SEVENTEEN banner with neighbouring previews, quick booking, eight source-order posters with badges and keyboard overlays, editorial tabs, nine-offer carousel, app download and full introduction. Shelves contain 16/28/5 movies and named React informational sections. Recovered CSS-embedded image bytes only; no page conversion or generated runtime metadata. Source 6/8/35/44 reviewed, screenshots `artifacts/ui/p3/`. Two discovery tests pass: carousel, trailer unavailable dialog, editorial switching, valid home booking context, shelf counts, loaded images and 390px overflow. Production build/format pass. Existing saved references hide some lazy-loaded artwork; supplied valid images are displayed. Blog tab data receives full editorial verification in P12; other regions have only captured availability.

Commit: `feat(ui): implement cinema home and complete movie shelves`.

## P4 evidence — 2026-10-28

Replaced generated active/archive detail rendering with named components. Active: dark trailer hero, overlapping poster, exact runtime/date/rating, eight cast, unknown producer, synopsis and all 31 captured cinema rows with distinct formats/times. Archive: source metadata, four stills, four cast rows, updating trivia, review excerpt and related links. Unknown movies no longer fall back to karaoke. Source 48/49 screenshots compared; full-page app captures in `artifacts/ui/p4/`; header/content widths refined against these references. Two tests pass for exact facts, Da Nang schedule, booking URL, archive/no sessions, still dialog and unknown route. Build/format pass. Missing trailer media remains explicitly unavailable. Later dates show no sessions rather than invented availability. Archive review expansion has no supplied full review and says so.

Commit: `feat(ui): rebuild movie detail and archive layouts`.

## P5 evidence — 2026-10-28

Rebuilt selection as three collapsible panels, 13 city chips, movie carousel, three-day strip and cinema/session filter; added five-label progress, orange-top summary and right-column actions. Versioned and validated stored drafts, reducer-based dependent resets, URL prerequisites, context entry and expiry recovery. Source 46/47/50 inspected and captured independently at `artifacts/ui/p5/`; desktop and 360px overflow checked. Six targeted tests pass, including all selection states, malformed storage, dependent reset, complete booking/refresh/provider return and expired hold. Build/format pass. Corrected global CSS rules that overrode Tailwind font/colour utilities. Unknown schedules are explicit empty states; only captured dates/times can be selected.

Commit: `feat(ui): reproduce cinema booking selection states`.

## P6 evidence — 2026-10-28

RAP 7 now has explicit coordinates for 141 single seats in K–A order, reverse numbering, two-column aisle gap and 26 captured sold seats. H7 uses the captured late single-ticket quote (50,000 VND); removed row-letter surcharges and fabricated VIP/couple rows. Geometry, screen line, both row labels and multi-width legend reviewed against source 51. Group-selection utility handles atomic double/triple groups and eight occupied places; no such groups occur in this capture. Two seating tests pass (coordinates, sold seats, atomic groups, capacity, H7, refresh, session reset, mobile local scrolling). Build/format pass; screenshot in `artifacts/ui/p6/`. Wider seat-layout container matches this source family. Unprovided auditorium maps at other cinemas display unavailable instead of borrowing RAP 7. Hold expiry continues to require reselection.

Commit: `feat(ui): implement accurate auditorium seating and hold states`.

## P7 evidence — 2026-10-28

Seven rounded concession cards use source order, full visible descriptions, exact prices, first-card recommendation/one-ticket badges, explicit imagery and compact minus/count/plus controls. Checkout header is compact, timer and summary sit in the right column, and actions preserve valid seat choices. Source 52 compared; screenshot `artifacts/ui/p7/concessions.png`. Concession test passes for seven cards, 140,000 checkpoint, decrement-to-zero, Combo 3/4/Ovaltine total, reload, back and mobile overflow. Build/format pass. Supplied product images are shown even where source lazy-loading left blank slots. Later order alias iCombo 1 Big STD is handled in the P8 confirmation ticket.

Commit: `feat(ui): match concession cards quantities and order totals`.

## P8 evidence

References 53, 54, 2: authored provider fixtures, promotion and Stars panels, ticket-shaped consent dialog, and standalone MoMo order/expiry composition. Five provider logos/order and 140,000 total verified. Payment is a local preview; QR is deliberately non-payable, no captured transaction data or fabricated success. Six targeted browser checks passed (coverage plus payment), including return, refresh, consent, cancellation, expired hold and mobile overflow. Build and formatting pass. Screenshots: artifacts/ui/p8. Final P15 review will refine decorative background and compare full-page spacing.

Commit: `feat(ui): reproduce checkout confirmation and MoMo payment UI`.

## P9 evidence

References 23-25: cinema-specific 4/5/4 movie records, full authored information components, price graphics below schedules, broad gallery with neighboring slides, city/cinema selectors and six dates. Recovered embedded CSS image assets including all five Sala images. Unknown cinemas show unavailable. Four browser tests pass for counts, date empty states, selection navigation, booking context, mobile overflow. Full-page screenshots in artifacts/ui/p9 reviewed; adjusted gallery ratio to 1040/440. Build and Prettier pass. Source captures omit film times; selecting Karaoke exposes separately verified movie-schedule times, other unavailable schedules are explicit.

Commit: `feat(ui): rebuild cinema galleries schedules and price sections`.

## P10 evidence

References 27-32 and 9: authored experience/participation fixtures, separate technology/style/amenity groups, seven-venue carousel, image tabs and wide galleries, paired benefit title/body records. Gallery counts 15/12/15/8/7 and participation 2/6/6/2 verified. Recovered Parc position 9 and Cinemunch positions 1/3 from CSS image data. U22 has shaped source banner, dismissible region guide, dependent selectors, price/combo graphics, all nine conditions, signup and movie carousel. Only captured Nguyen Du U22 prices supplied; other venue prices explicitly unavailable. Seven targeted browser tests pass; build/format pass; screenshots artifacts/ui/p10. Full-page Boulevard reviewed.

Commit: `feat(ui): implement premium cinema and U22 experiences`.

## P11 evidence

References 14-18: 24 hand-reviewed merchandise records, genuine local images, exact source prices and 11/6/2/1/4 category counts. Removed phantom logo products and unreferenced sorting. Four-column square-image grid, category underline, breadcrumb, details hover/focus, Buy now and Add controls. Separate validated cart module persists quantities and discards unknown/corrupt stored records. Seven targeted tests pass including prices, counts, buy preview, cart refresh/remove and mobile overflow. Build and formatting pass; screenshots artifacts/ui/p11. Ordering remains explicitly local with no shipping/payment integration.

Commit: `feat(ui): rebuild CineTag with verified merchandise records`.

## P12 evidence

References 0/3/4/5/21/33/34/38/40/41/45: six authored 15-row directories with separate filter models and view badges; named React article bodies with 3/3/5 figures, emphasis, links and ordered related cards; 16/5 film credits with source roles and profile facts, James gallery/biography and Tran Thanh updating states. Lower introductions restored separately per directory family. Unknown details/pages explicitly unavailable; filters only use supplied metadata. Eleven targeted tests pass across initial run and rerun of two transient browser-loading failures. Build/Prettier pass; artifacts/ui/p12 screenshots; library full-page layout reviewed. Quy Tu credit image is explicitly unavailable rather than using a mismatched legacy asset. Further keyboard/mobile and visual review in P15.

Commit: `feat(ui): rebuild cinema editorial library and people pages`.

## P13 evidence

References 1/7/10-13/19/20/22/26/36/37/39/43 use authored membership, policies, FAQs, services and promotion content. Nine promotion cards, five service sections, ten complete FAQ answers; captured search uses an explicit empty scenario while normal catalog search works. Feedback validates locally and explicitly reports that nothing was sent. Sixteen targeted browser checks pass including mobile overflow; screenshots artifacts/ui/p13. Membership comparison corrected sidebar width, source benefit icons and 600px infographic sizing. Build and formatting checked. External account/payment submission remains outside this UI phase.

Commit: `feat(ui): complete cinema membership support offers and policy pages`.

## P14 evidence

Reference 42: isolated Galaxy Studio masthead, recovered source canvas cinema-interior banner, horizontal gray search bar with green action, six featured jobs and pagination. Removed invented navy hero and CV collection. Filtering, unavailable page/detail, keyboard-dismissed application notice, mobile width and return to cinema home pass the targeted browser test. Build passes; screenshot artifacts/ui/p14/careers.png. Banner mismatch found during visual inspection and corrected before commit. No recruitment state enters booking.

Commit: `fix(ui): isolate ancillary recruitment from cinema UX`.
