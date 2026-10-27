# Cinema UI implementation phase checklist

This checklist tracks the corrected plan dated 2026-10-27. Existing approximate pages are not accepted merely because they render. P0 documents the audit; P1-P15 remain pending. Commit after each completed phase as requested.

## Phase gates

| Phase | Scope                                                   | Status                  | Evidence / commit                       |
| ----- | ------------------------------------------------------- | ----------------------- | --------------------------------------- |
| P0    | Correct scope and freeze the audit                      | Audit and plan complete | This planning revision; see git history |
| P1    | Authored React architecture and fixtures                | Pending                 | Not yet recorded                        |
| P2    | Cinema shell, layouts, and shared controls              | Pending                 | Not yet recorded                        |
| P3    | Cinema homepage and movie shelves                       | Pending                 | Not yet recorded                        |
| P4    | Distinct active and archive movie details               | Pending                 | Not yet recorded                        |
| P5    | Booking selection states                                | Pending                 | Not yet recorded                        |
| P6    | Accurate auditorium and seat-hold UI                    | Pending                 | Not yet recorded                        |
| P7    | Concessions and checkout layout                         | Pending                 | Not yet recorded                        |
| P8    | Payment, ticket confirmation, and MoMo                  | Pending                 | Not yet recorded                        |
| P9    | Cinema galleries, schedules, and price sections         | Pending                 | Not yet recorded                        |
| P10   | Premium experiences and U22                             | Pending                 | Not yet recorded                        |
| P11   | Correct CineTag merchandise categories                  | Pending                 | Not yet recorded                        |
| P12   | Library, editorial, and people                          | Pending                 | Not yet recorded                        |
| P13   | Membership, offers, support, legal, search              | Pending                 | Not yet recorded                        |
| P14   | Isolate ancillary recruitment coverage                  | Pending                 | Not yet recorded                        |
| P15   | Fidelity, accessibility, formatting, and final evidence | Pending                 | Not yet recorded                        |

## Delivery checklist

- [x] P0: Re-read all 55 references, distinguish cinema from ancillary recruitment, audit incorrect data/layouts, document architecture and phases.
- [ ] P1: Authored React architecture and fixtures; complete its tasks and acceptance gate in the main plan before committing.
- [ ] P2: Cinema shell, layouts, and shared controls; complete its tasks and acceptance gate in the main plan before committing.
- [ ] P3: Cinema homepage and movie shelves; complete its tasks and acceptance gate in the main plan before committing.
- [ ] P4: Distinct active and archive movie details; complete its tasks and acceptance gate in the main plan before committing.
- [ ] P5: Booking selection states; complete its tasks and acceptance gate in the main plan before committing.
- [ ] P6: Accurate auditorium and seat-hold UI; complete its tasks and acceptance gate in the main plan before committing.
- [ ] P7: Concessions and checkout layout; complete its tasks and acceptance gate in the main plan before committing.
- [ ] P8: Payment, ticket confirmation, and MoMo; complete its tasks and acceptance gate in the main plan before committing.
- [ ] P9: Cinema galleries, schedules, and price sections; complete its tasks and acceptance gate in the main plan before committing.
- [ ] P10: Premium experiences and U22; complete its tasks and acceptance gate in the main plan before committing.
- [ ] P11: Correct CineTag merchandise categories; complete its tasks and acceptance gate in the main plan before committing.
- [ ] P12: Library, editorial, and people; complete its tasks and acceptance gate in the main plan before committing.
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
