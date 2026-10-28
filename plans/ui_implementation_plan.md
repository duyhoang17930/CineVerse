# CineVerse cinema UI — corrected React implementation plan

Revision: 2026-10-27. This plan supersedes the earlier implementation plan and its completion claims.

## 1. Product and scope

Build a **cinema website**. Its primary journey is discover a movie → choose a cinema and showtime → select seats → choose concessions → choose payment → confirm booking information. `/` must always be the cinema landing page. Movie artwork, schedules, ticket booking, membership, and cinema experiences define the application.

There are **55 saved HTML references**. These include multiple states of booking/membership, duplicate operation-policy content, a separate MoMo provider page, and **one ancillary recruitment-portal capture**. Recruitment is a support/footer destination. It must never determine the homepage, primary navigation, design language, or implementation priority. Account for that single source late in the plan without expanding into a recruitment product.

This revision delivers a fresh audit and plan. Existing route availability does not mean the corrective phases below are complete.

### Implementation rules

1. Use React function components, strict TypeScript, and Tailwind CSS.
2. Author each layout and reusable component deliberately from the reference. Do not paste whole saved documents into JSX.
3. **Do not convert HTML into JSON, DOM trees, semantic-block files, generated TSX, or other runtime page descriptions.** This also prohibits offline conversion pipelines; avoiding browser-side parsing alone is insufficient.
4. Remove the dependency on `reference(index)`, `reference-ui.json`, generated page fixtures, fuzzy asset lookup, and generic document renderers as features are replaced. Renaming these structures does not solve the problem.
5. No `dangerouslySetInnerHTML`, `DOMParser`, HTML-to-React packages, dynamic tag rendering, raw HTML imports, or iframes of saved pages.
6. Hand-author small, typed domain fixtures: movies, cinemas, sessions, seat maps, products, concessions, offers. Review their values against the source. These are application records, not serialized page markup.
7. Write article/legal/membership content in named React content components with normal paragraphs, headings, lists, links, figures, and purpose-built tables. Shared typography is allowed; a generic page/content-tree interpreter is not.
8. Reuse verified local images/fonts already available. Map explicit semantic asset keys to paths. Do not choose images by fuzzy title matching or positional slices of an image inventory.
9. Keep this work UI-only. Do not implement or modify backend microservices, production authentication, payments, order processing, or application submission.
10. Keep the public gateway/BFF as the future integration boundary. The browser must not discover or call internal microservice hosts.
11. Preserve Vietnamese text/diacritics and UTF-8. Do not invent movie facts, seat-price rules, offer terms, or missing images.
12. Format every phase with Prettier and commit after every completed phase.

### Reference authority

The supplied Galaxy Cinema pages are the visual authority; CineVerse is the project name. Keep branding behind one component so a name/logo change does not become a redesign. Preserve the source's cinema hierarchy, artwork proportions, color roles, and layout. Replace captured personal identity with anonymous demo details. Captured October 2026 dates and prices are deterministic UI fixtures, not current live commercial claims.

Read-only inspection of the source and screenshots is permitted for analysis. It must not produce application code or runtime data through an HTML conversion process. This planning revision does not run the existing content-generation pipeline.

## 2. Re-audit findings

See [ui_reference_audit.md](ui_reference_audit.md) for every source filename and state.

| Finding                                                              | Required correction                                                                                                                                                          |
| -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Previous tests checked route rendering, not design fidelity          | Separate route, interaction, content, and visual acceptance                                                                                                                  |
| App still imports generated snapshot records                         | Replace with reviewed domain fixtures and explicitly authored React pages                                                                                                    |
| Product extraction included cinema logos as products                 | Correct CineTag counts to **11 / 6 / 2 / 1 / 4**, totaling **24**, not 34                                                                                                    |
| Home is a simplified gallery/card page                               | Restore centered banner with side previews, overlapping quick booking, source movie overlays, regional filter, editorial tabs, offer carousel, app section, and introduction |
| Active and library movie detail share one simplified layout          | Implement distinct templates: wide trailer hero versus compact archive poster/metadata layout                                                                                |
| Booking uses a select and large grid                                 | Restore three collapsible panels, city chips, movie carousel, session/date filters, and right-side summary/actions                                                           |
| Seats/prices are inferred from row letters                           | Use explicit auditorium coordinates, aisles, groups, availability, and quoted ticket types                                                                                   |
| Six concessions instead of seven; incorrect values                   | Add Ovaltine; correct Combo 3/4 prices and contents                                                                                                                          |
| Payment provider list differs from source                            | OnePay, ShopeePay, MoMo, Zalopay, HSBC/Payoo in the captured order                                                                                                           |
| Checkout keeps the main header and generic confirmation card         | Use compact logo/cancel header for concessions/payment and ticket-shaped confirmation dialog                                                                                 |
| U22 is a generic article                                             | Restore banner, region spotlight/guide, selectors, two-column price/combo graphics, conditions, signup, and movie carousel                                                   |
| Cinema details use limited imagery/arbitrary schedules               | Each cinema gets its own gallery, film list, dates, price graphic, and description                                                                                           |
| Generic catalogs lose filters and source density                     | Restore page-family filters and 15 visible rows where captured                                                                                                               |
| Profile credits and metadata are simplified                          | Preserve roles, missing-information states, and all captured filmography entries                                                                                             |
| Search uses a replacement query                                      | Source shows zero results for the visible phrase **Án Mạng Karaoke**; reproduce that test state explicitly                                                                   |
| Career page has an invented navy hero and extra application workflow | Keep only the ancillary captured screen; cinema homepage and booking remain the priority                                                                                     |

### Exact concession fixtures

| Source order | Product           |     VND | Contents                                             |
| ------------ | ----------------- | ------: | ---------------------------------------------------- |
| 1            | Combo 1 Big       |  90,000 | One popcorn + one Pepsi; recommended for one ticket  |
| 2            | Combo 1 Big Extra | 110,000 | One popcorn + one Pepsi + optional snack             |
| 3            | Combo 2 Big Extra | 129,000 | One large popcorn + two large Pepsi + optional snack |
| 4            | Combo 2 Big       | 109,000 | One large popcorn + two large Pepsi                  |
| 5            | Combo 3           | 149,000 | Two popcorn + three Pepsi                            |
| 6            | Combo 4           | 229,000 | Three popcorn + four Pepsi                           |
| 7            | Combo 1 Ovaltine  |  95,000 | One sweet popcorn + one 22oz Ovaltine                |

Captured booking checkpoint: **Án Mạng Karaoke**, Galaxy Cinema Coop Đà Nẵng, RAP 7, 22:30 on 27/10/2026, H7, one ticket for **50,000 VND**. Adding one Combo 1 Big gives **140,000 VND**. Every later summary and the MoMo view must agree.

## 3. Routes and component ownership

| Area            | Routes                                                           | Main React components                                         |
| --------------- | ---------------------------------------------------------------- | ------------------------------------------------------------- |
| Cinema home     | `/`                                                              | HomePage, HeroCarousel, QuickBookingBar, HomeMovieSection     |
| Movie shelves   | `/movies/now-showing`, `/movies/coming-soon`, `/movies/imax`     | MovieListingPage, MovieTabs, MoviePosterCard                  |
| Library/details | `/movies/library`, `/movies/:slug`                               | MovieLibraryPage, NowShowingMoviePage, LibraryMoviePage       |
| Cinemas         | `/cinemas`, `/cinemas/:slug`                                     | CinemaDirectoryPage, CinemaDetailPage, CinemaSchedule         |
| Booking         | `/booking` plus valid step/context state                         | BookingFlow, BookingProgress, step components, BookingSummary |
| Payment preview | `/payment/momo`, deliberate alternate-provider preview           | MomoPaymentPage, PaymentReturnState                           |
| Premium         | `/special-cinemas`, `/amenities/:slug`                           | PremiumCinemaPage, PremiumHallPage, AmenityPage               |
| U22             | `/ticket-prices/u22`                                             | U22Page, RegionGuide, U22PricePanel                           |
| Merchandise     | `/cinetag/:category`                                             | CineTagPage, ProductCard, ProductActions                      |
| Editorial       | `/reviews`, `/blog`, `/movies/monthly`, detail routes            | EditorialListPage, named article components                   |
| People          | `/people/actors`, `/people/directors`, profile routes            | PeopleDirectoryPage, PersonProfilePage, FilmographyList       |
| Membership      | `/membership/rules`, `/membership/benefits`, `/membership/guide` | MembershipPage, MemberIntroCard, explicit tab content         |
| Offers/support  | `/promotions`, detail, `/support`, `/feedback`, `/services`      | Offer pages, FAQ, feedback form, service panels               |
| Company/legal   | `/about`, `/legal/terms`, `/legal/operation`, `/legal/privacy`   | Dedicated content/page components                             |
| Search          | `/search?q=...`                                                  | SearchPage, SearchResultList, SearchEmptyState                |
| Ancillary       | `/careers` from support/footer only                              | Isolated captured-screen component                            |

Preserve explicit aliases for saved URLs, including the Nguyễn Du UUID URL and premium-hall paths. Match exact aliases before generic routes. Unknown slugs must show an intentional unavailable/not-found view, never another movie or cinema. Reference-state IDs belong only in development/test configuration, not component business logic.

### Intended file structure

```text
src/
  app/                   App.tsx, routes.tsx, providers.tsx
  layouts/               CinemaLayout, BookingLayout, EditorialLayout, ProviderLayout
  components/
    ui/                  Button, Field, Select, Dialog, Tabs, Accordion, Toast
    navigation/          Brand, Header, DesktopNav, MobileNav, Footer, Breadcrumbs
    cinema/              PosterCard, LandscapeMovieCard, RatingBadge, AgeBadge
    media/               HeroCarousel, PhotoGallery, TrailerDialog
  features/
    home/
    movies/
    cinemas/
    booking/
      components/
      steps/
      bookingReducer.ts
      bookingSelectors.ts
      bookingStorage.ts
      bookingTypes.ts
    payments/
    experiences/
    cinetag/
    editorial/articles/  Named hand-authored React article components
    people/
    membership/content/  RulesContent, BenefitsContent, GuideContent
    support/
    legal/content/       PrivacyContent, TermsContent, OperationContent
    ancillary/
  domain/                Pure entity/DTO types, no React imports
  fixtures/              Hand-authored reviewed domain modules
  services/              ports/, mock/, gateway/
  assets/catalog.ts      Explicit semantic keys to verified local assets
  styles/                tokens.css, globals.css
tests/
  ui/
  visual/
  fixtures/
```

Migrate gradually; do not create empty directories or a second full implementation. Move each feature when replacing it. Shared domain types, service ports, and visual primitives should prevent circular imports.

## 4. Visual system and responsive behavior

- Match the white cinema header, ticket-shaped orange purchase button, dropdown navigation, CineG shortcut, search, and logged-out/member variants.
- Blue identifies selected tabs/dates, section rules, and the quick-booking sidebar heading. Orange identifies purchase actions, totals, selected seats, and age badges. Preserve these roles.
- Use Nunito Sans and measured weights/sizes. Avoid turning all headings into oversized bold text.
- Desktop content is roughly 1,248–1,280px depending on family. Measure source and app at the same viewport before fixing exact tokens; do not impose a single narrow layout.
- Editorial layouts are approximately two-thirds content and one-third sidebar; the source sidebar is materially wider than the current 280px.
- Use separate image slots for 2:3 posters, landscape sidebar movie images, cinema banners, square products, portraits, stills, and pricing graphics.
- Booking uses pale gray background and distinct white panels. Back/continue/payment actions align under the desktop right summary.
- Selection/seating retain cinema navigation. Concessions/payment switch to compact logo/cancel header. Keep the five visible progress labels.
- Premium pages need centered titles, image tabs, broad galleries, and generous spacing. Keep cinema/technology/style/amenity sections distinct.
- Source carousel clones are not extra entities. Lazy-load placeholders are not artwork. Reuse verified images where available; preserve an explicit unavailable slot where no image exists.
- At 768px, collapse or reposition sidebars without losing booking controls. At 390px/360px, keep tap targets, labels, totals and consent readable; make only maps/carousels/tables scroll locally.
- Source captures are desktop references. Mobile adaptations must preserve content and hierarchy; do not claim a mobile screenshot match where no mobile source was supplied.

## 5. Microservice-safe data/state design

Keep one configurable public gateway/BFF HTTP client. Microservice ownership informs feature boundaries; it does not require separate frontend apps or direct internal service URLs.

| Port                | UI responsibility                        | Later server authority                      |
| ------------------- | ---------------------------------------- | ------------------------------------------- |
| CatalogPort         | Movie/people displays and filtering      | Published metadata/status                   |
| CinemaPort          | Cities, cinemas, images, amenities       | Cinema configuration                        |
| SchedulingPort      | Movie/cinema/date/session choices        | Session, format, auditorium identity        |
| SeatingPort         | Map, selected IDs, availability display  | Inventory and seat holds                    |
| BookingPort         | Draft flow, quote display, validation    | Order identity, quote, expiry, eligibility  |
| ConcessionsPort     | Product rows and quantities              | Available products/prices per venue/session |
| PromotionPort       | Voucher input, benefits, errors          | Eligibility, stacking, discounts            |
| IdentityLoyaltyPort | Member/auth UI, tier and Stars           | Authentication and loyalty balance          |
| PaymentPort         | Method selection, handoff, return states | Transactions, QR payload, payment status    |
| ContentPort         | Editorial/FAQ/company displays           | Published content/versioning                |
| MerchandisePort     | CineTag cards and local cart             | Stock, fulfilment, checkout                 |
| SupportPort         | Form validation/pending/result UI        | Submission delivery                         |

Do not invent endpoint paths. Mock adapters return typed promises with explicit loading/empty/error scenarios. Feature components consume domain view models, not source HTML or snapshot IDs. Keep all backend work outside this plan.

Booking reducer context: movie ID, city ID, cinema ID, date, showtime ID, auditorium ID, seat/group IDs, concession quantities, applied vouchers, Stars redemption, payment method, quote, hold expiry, consent. Derive totals from line items. Use versioned validated session storage for local drafts. Invalid storage recovers to a coherent initial state.

Changing city/movie/cinema/date/session invalidates incompatible downstream choices. Back navigation preserves valid choices. URLs cannot skip prerequisites. Expired holds require reselection rather than silently extending old reservations. Use deterministic clocks for visual fixtures and a running clock for interaction checks.

## 6. Phased delivery

Each phase ends with a build, relevant interaction/content/visual checks, Prettier validation, a checklist update, and a separate commit. These are internal quality gates, not repeated permission requests. A large phase may include additional focused commits but still needs an explicit completion checkpoint.

### P0 — Correct scope and freeze the audit

**Status:** completed for this planning revision. **References:** all 55.

- Classify every filename and actual page/state, including all six `No title` references.
- Distinguish repeated states from unique templates; record duplicate operation policy and the separate provider/recruitment sources.
- Record correct counts, prices, provider names, selected states, missing assets, and current implementation gaps.
- Make cinema homepage and booking the first delivery milestones.

**Deliverables:** this plan, `ui_reference_audit.md`, `ui_phase_checklist.md`. **Gate:** 55 IDs mapped exactly once; no source omitted; corrective phases remain unchecked.

**Commit:** `docs(ui): re-audit cinema references and define corrective React phases`.

### P1 — Authored React architecture and fixtures

**Status:** completed 2026-10-28; see P1 evidence in `ui_phase_checklist.md`. Visual feature reconstruction remains P2 onward.

**Dependency:** P0. **Size:** medium.

1. Inventory reusable code. Retain suitable focus-managed Dialog, fonts, basic routing, verified images, and the local Vite header fix; reuse does not imply visual approval.
2. Define pure domain types and explicit asset keys. Separate poster/landscape/hero artwork fields.
3. Hand-author reviewed home/booking/domain fixtures. Do not regenerate them from HTML.
4. Establish layouts and route ownership, with a test asserting `/` is the cinema home.
5. Retire the content-generation workflow. Remove generated-data imports feature by feature as replacements land; do not build new components around `reference(index)`.
6. Move reference-state mapping into test/development helpers independent of production entities.
7. Add a non-mutating `format:check` command; ignore source HTML and downloaded assets in formatting.

**Files:** `app/*`, `domain/*`, `fixtures/*`, `assets/catalog.ts`, `services/ports/*`, formatter config.

**Gate:** builds cleanly, cinema home remains accessible, fixtures contain entities rather than layout trees, no new parsing/generation pipeline.

**Commit:** `refactor(ui): establish authored cinema feature architecture`.

### P2 — Cinema shell, layouts, and shared controls

**Dependency:** P1. **Size:** medium. **References:** all cinema pages, particularly 6/11/46/52.

1. Implement `CinemaHeader`, desktop/mobile menus, member menu, `CinemaFooter`, and `Brand` from measured proportions.
2. Restore ticket-button shape, menu spacing, CineG shortcut, search, avatar/Stars, register/login affordances.
3. Make dropdown navigation keyboard-usable; retain only minimal supporting auth states where dialog interiors are not captured.
4. Add compact `BookingHeader` and route/stage-based shell selection.
5. Implement `EditorialLayout` and a complete sidebar quick-booking panel: movie, cinema, date, progression. Use landscape movie cards below it.
6. Build section heading, breadcrumb, underline tabs, date tabs, age/rating badges, form field, stepper, accordion, dialog, empty/error controls.
7. Match footer groups, contact/social area, separators, and links. Recruitment stays within support/footer navigation.

**Gate:** shell comparisons at 1440/1280px; functional at 768/390/360px; no menu overflow; proper dialog Escape/focus restoration; correct header variant.

**Commit:** `feat(ui): rebuild cinema navigation layouts and shared controls`.

### P3 — Cinema homepage and movie shelves

**Dependency:** P2. **Size:** large. **References:** 6, 8, 35, 44.

**Components:** HomePage, HeroCarousel, QuickBookingBar, MovieTabs, RegionPicker, MoviePosterCard, EditorialHighlights, PromotionCarousel, AppDownloadSection.

1. Rebuild centered wide carousel with neighboring slides, arrows, and dots. Freeze initial slide for visual review; use correct banner artwork.
2. Overlap the four-stage quick booking bar at the banner bottom. Disable dependent controls and reset downstream selections on change.
3. Restore now/soon/IMAX tabs and nationwide/location selection.
4. Render eight home movies in source order with score ribbons, age badges, titles, and purchase/trailer hover/focus overlays.
5. Rebuild asymmetric editorial section: review/blog tabs, one featured item, three smaller rows, social/view metadata, and more link.
6. Restore promotion carousel, app/online-booking section, and lower cinema introduction.
7. Full shelves contain 16 now-showing, 28 coming-soon, five IMAX records. Missing artwork retains card dimensions and an intentional placeholder.
8. Restore lower listing-page informational sections, particularly IMAX explanation/pricing link. Rendering only posters is incomplete.

**Gate:** cinema identity immediately apparent; no jobs on home; source counts and overlays checked; quick booking passes correct context; above/below-fold composition reviewed.

**Commit:** `feat(ui): implement cinema home and complete movie shelves`.

### P4 — Distinct active and archive movie details

**Dependency:** P3. **Size:** large. **References:** 48, 49.

1. `NowShowingMoviePage`: full-width dark trailer hero, centered landscape artwork/play control, overlapping portrait poster, title/age, runtime/date, rating/votes, producer, genres, director and cast chips.
2. Match Án Mạng Karaoke metadata and all eight cast names. Remove fabricated genres/facts.
3. Synopsis and schedule: six dates, region/cinema filters, cinema-specific format/time groups. Account for every captured cinema row, not a handful of identical generic sessions.
4. `LibraryMoviePage`: compact poster/play overlay, breadcrumb, view/rating details, producer/cast/genre/country/director, synopsis, four stills, cast rows, trivia, review/more, related articles, cinema sidebar.
5. Cua Lại Vợ Bầu: 102 minutes, 12/02/2021, NT Studio, Nhất Trung. Do not invent an active booking schedule for this archive record.
6. Implement trailer dialog with real supplied media or a designed unavailable state. No fake trailer or toast pretending to play one.
7. Use explicit entity relations; unknown detail routes must not display karaoke data by default.

**Gate:** visually distinct detail templates, exact source facts and relationships, readable still/cast layouts, selected showtime correctly enters booking.

**Commit:** `feat(ui): rebuild movie detail and archive layouts`.

### P5 — Booking selection states

**Dependency:** P2–P4. **Size:** large. **References:** 46, 47, 50.

**Components:** BookingFlow, BookingProgress, LocationPanel, MovieSelectionCarousel, ShowtimePanel, BookingSummary, BookingActions.

1. Restore all five progress labels with blue active underline and disabled future states.
2. Three expandable panels on the left; orange-top summary and actions on the right.
3. Empty state: location panel expanded with all 13 location chips; movie/session collapsed; placeholder poster; zero total; disabled Continue.
4. Đà Nẵng state: selected location heading collapsed, movie carousel expanded. Do not turn carousel clones into duplicate movies.
5. Session state: selected location/movie headings collapsed; session panel expanded with dates and cinema filter.
6. Match two cinemas and times: AEON Thanh Khê 22:15; Coop Đà Nẵng 22:00, 22:30, 23:00, 23:30. Selected checkpoint is 22:30/RAP 7.
7. Place desktop back/continue under the summary; define a compact mobile summary/action layout.
8. Implement reducer validation, refresh/back, prerequisite guards, and entry from home/movie/cinema pages.

**Gate:** all three source states reproducible independently; no stale storage contamination; changing location clears incompatible cinema/session context; summary matches choices.

**Commit:** `feat(ui): reproduce cinema booking selection states`.

### P6 — Accurate auditorium and seat-hold UI

**Dependency:** P5. **Size:** large. **Reference:** 51.

1. Hand-author reviewed `AuditoriumLayout`: row/column coordinates, aisles, seat IDs, groups, types, sold states, and screen position. A rectangular row-length loop is insufficient.
2. Match rows K–A, reverse numbering, aisle gaps, left/right labels, and bottom screen marker.
3. Implement single/VIP/couple/triple visual representations. Legend entries alone do not implement groups. If a type is absent from the captured auditorium, document that; do not arbitrarily assign it to a row.
4. Make actual groups atomic; enforce the eight-seat limit by occupied places. Sold seats cannot be selected.
5. Match gray sold, orange selected, available outlines, and distinct legend geometry/colors.
6. Change-showtime controls use source late-evening options; session change invalidates seats and related quote/hold state.
7. Bind price/type to the session's quote fixture, not a row-letter heuristic. Captured H7 is one 50,000 VND ticket.
8. Hold timer persists/reconciles through refresh; expiration requires reselection. Add keyboard/assistive-technology seat status and local mobile map scrolling.

**Gate:** seating geometry and selected/sold state match reference; correct H7 total; groups/seat limit work; no silent renewal on expiry.

**Commit:** `feat(ui): implement accurate auditorium seating and hold states`.

### P7 — Concessions and checkout layout

**Dependency:** P6. **Size:** medium. **Reference:** 52.

1. Switch to compact logo/cancel header while keeping progress labels and footer.
2. Render seven concession cards with the exact order, prices, and contents in Section 2.
3. Match image area, title/body/price typography, rounded cards, and right minus/count/plus control.
4. First card has recommendation/one-ticket badges and highlighted border.
5. Quantities update quote lines. Support the source's later `iCombo 1 Big STD` order label without confusing the product identity.
6. Place hold countdown above right summary; retain age/format/cinema/session/seat details.
7. Handle zero, decrement-to-zero, skip, back navigation, and expiry without defaulting food into ordinary bookings.

**Gate:** all seven products; correct Combo 3/4/Ovaltine; H7 + Combo 1 Big = 140,000; no unrelated customer form displaces the design.

**Commit:** `feat(ui): match concession cards quantities and order totals`.

### P8 — Payment, ticket confirmation, and MoMo

**Dependency:** P7. **Size:** large. **References:** 53, 54, 2.

**Components:** PaymentStep, VoucherEntry, MemberPromotions, StarsRedemption, PaymentMethodList, BookingConfirmationTicket, MomoPaymentPage.

1. Restore two left panels: promotions/Stars and providers; keep countdown, summary and payment action on the right.
2. Voucher input/Apply, multiple-voucher note, expandable personal offers, zero-Stars state; explicit demo valid/invalid/remove responses without pretending to establish production discount rules.
3. Exact five providers in order with local logos and captured promo text. MoMo selected in the reference. Do not replace OnePay with VNPAY or omit ShopeePay/Payoo.
4. Preserve transaction-policy copy and links. Do not insert an unreferenced profile form above it.
5. Ticket-shaped confirmation: external close control, film/format/age, cinema/date/time, auditorium/ticket/seat/concession, blue total strip, perforation/cutouts, acknowledgement/consent, policy links, orange action.
6. Reference fixture reproduces the captured checked state; ordinary-flow tests cover unchecked/checked. The modal is not a success page.
7. MoMo view: provider masthead, pale decorative background, narrow order/expiry column, large magenta QR/instructions panel, return/help links, provider footer.
8. Use a synthetic non-production QR placeholder/demo order identity. Never reuse a captured payment token, personal identity, or transaction payload.
9. Preserve selected provider across handoff/return. Implement pending/cancelled/expired/error UI. A button click must not fabricate a completed charge.
10. Keep film/seat/food/amount identical across stages, refresh, and back navigation.

**Gate:** provider labels/order checked; 140,000 checkpoint; correct checkout shell and ticket anatomy; focus/consent behavior; faithful MoMo composition; valid expiry recovery.

**Commit:** `feat(ui): reproduce checkout confirmation and MoMo payment UI`.

### P9 — Cinema galleries, schedules, and price sections

**Dependency:** P3–P5. **Size:** large. **References:** 23, 24, 25.

1. Broad carousel with neighboring slides and dots above cinema title/address/hotline and paired region/cinema selectors.
2. Bind each cinema's actual gallery. Sala's source photo URLs use generic filenames; matching only strings containing `sala` loses its gallery.
3. Restore six-day date strip and venue-specific movies: Nguyễn Du four, Sala five, Thanh Khê four.
4. Keep date/cinema filtering, movie score/age/poster information, and showtime destinations coherent.
5. Put price graphic and full information in the source sequence below schedules; do not force them into a generic editorial sidebar.
6. Preserve legibility of the actual price image and optional zoom; no invented universal price table.
7. Provide the cinema-directory navigation needed to reach these pages; unsupplied details remain intentionally unavailable.

**Gate:** each venue has correct imagery, address, films, pricing and description; unknown slug never falls back to another cinema; booking links preserve venue/date.

**Commit:** `feat(ui): rebuild cinema galleries schedules and price sections`.

### P10 — Premium experiences and U22

**Dependency:** P2, P9. **Size:** large. **References:** 27–32, 9.

**Premium**

1. Seven-venue carousel; separate technology (Onyx x Dolby Atmos, IMAX with Laser), style (Romántico, Lagom, Aqualis, Laurus, Cine de Kids), and amenity groups.
2. Parc Mall: three image tabs, 15-position wide gallery, description/address, booking CTA. Use tabs, not a generic select replacing the image choices.
3. Amenity template: four image tabs, wide gallery, participating venues, description, three paired benefit title/body items, CTA. Do not split titles and descriptions into unrelated cards.
4. Gallery positions: Boulevard 12, Cine de Play 15, Cinemunch 8, Didim 7. Preserve missing positions explicitly; do not renumber after deduplication.
5. Correct participation: Boulevard two venues, Cine de Play six, Cinemunch six, Didim two, with source names/addresses.

**U22**

1. Large shaped CineG banner; guided region spotlight overlay with help/dismiss behavior.
2. Paired city/cinema selectors in highlighted rounded bar, dependent values, source initial selection.
3. Side-by-side price and U22-combo graphics, conditions, signup CTA, current-movie carousel, lower introduction.
4. Preserve the source restriction against online U22 ticket purchase; do not create an unsupported U22 checkout path.

**Gate:** all seven references retain their distinct hierarchy; correct gallery positions/benefit pairs/participation; U22 is not a generic article page.

**Commit:** `feat(ui): implement premium cinema and U22 experiences`.

### P11 — Correct CineTag merchandise categories

**Dependency:** P1, P2. **Size:** medium. **References:** 14–18.

1. Breadcrumb/title, blue-underlined category tabs, four-column desktop grid, square imagery, compact titles, orange prices, paired Buy now/Add to cart controls.
2. Hand-author exactly 24 visible product records: 11 Movie-verse, six Fan Wibu, two Inner Child, one #Yolo, four Hè Đa Sắc.
3. Remove header/footer/logo products; every record has a genuine source card, explicit image, unique stable ID and reviewed price.
4. Restore details hover/focus affordance; preserve names and variant descriptions.
5. Provide minimal functional details/cart states supporting visible controls. Do not expand into a marketplace/shipping flow without designs.
6. Local cart supports add/remove/quantity/persistence behind its own state module. Merchandise and ticket concessions remain separate domains.
7. Do not add optional sorting/filter controls that displace the supplied reference layout.

**Gate:** exact counts/prices; no logo purchasable; both actions intentional; no undefined cart records; mobile products remain readable.

**Commit:** `feat(ui): rebuild CineTag with verified merchandise records`.

### P12 — Library, editorial, and people

**Dependency:** P2, P4. **Size:** large. **References:** 0, 3, 4, 5, 21, 33, 34, 38, 40, 41, 45.

1. Separate filter models: movie library genre/country/year/status/sort; people country/sort; reviews category/status/sort. Do not replace every family with search/A–Z.
2. Match captured 15-entry lists: thumbnail, title, Like control, **view-count** badge, excerpt, spacing, cinema sidebar. Distinguish views from likes; source counters must not be mislabeled as hearts.
3. Preserve pagination and mobile filter disclosure. Other fixture pages must not masquerade as captured source entries.
4. Hand-author named React article bodies for karaoke review, Shang Chi, October feature, preserving emphasis, links, figures/captions, subheadings and related-item order.
5. Restore breadcrumb, Like/share/view row and sidebar; handle clipboard errors intentionally.
6. Person header includes portrait, intro, birth date, height, nationality, gallery, filmography roles, biography and social/view controls.
7. Trấn Thành: 16 filmography items with roles; captured gallery/biography updating states. James Wan: facts, gallery, five film credits, supplied biography.
8. Credits use image/title/role rows, not a generic poster grid implying every credit is currently bookable.
9. Preserve lower introductory sections and explicit relationships. Unsupplied article/movie detail must not fabricate prose or route to unrelated content.

**Gate:** source filters and 15-row density; hand-authored article components; correct profile facts/credits/roles; distinct archive/current-film destinations.

**Commit:** `feat(ui): rebuild cinema editorial library and people pages`.

### P13 — Membership, offers, support, legal, search

**Dependency:** P2, P12. **Size:** large. **References:** 1, 7, 10–13, 19, 20, 22, 26, 36, 37, 39, 43.

**Membership**

- Match left mascot/signup card, three benefits, login/register, hotline/email/FAQ; right notification/policy tabs and three content pills.
- Write `RulesContent`, `BenefitsContent`, `GuideContent` directly in React. Preserve tier/points infographics, table-like graphics, app/QR instructions, and paragraph/list layout.
- Tab routing/active state and meaningful notification empty state; no generated semantic-block renderer.

**Offers/services**

- Nine offers in source order with sidebar. Detail 26 includes actual buy-one-get-one copy, graphic, conditions and related offers.
- Services covers advertising, room rental, Ticket Voucher, Gift Voucher, and group tickets with source images/copy and deliberate support actions.

**Support**

- Feedback: support tabs, contact details, name/email/phone/message, validation, pending/demo-result UI, correct sidebar proportions. Do not insert an unreferenced topic field as a layout substitute.
- FAQ: ten questions, complete readable expanded answers, active support tab, sidebar, keyboard-accessible accordion.

**Legal/company/search**

- Named privacy/terms/operation/about content components with source headings, paragraphs, breadcrumb, social/view row and sidebar.
- 36/37 share one operation-policy implementation; check multiple scroll positions if needed.
- Reproduce reference 7's zero results for **Án Mạng Karaoke** through a controlled search scenario. Ordinary catalog search may return matching movies in another scenario; do not substitute a nonsense query to force empty results.
- Preserve supplied policy copy as reference content, not a claim of current legal approval for CineVerse.

**Gate:** all source sections accounted for; tabs/accordion/forms work locally; no external submissions; no generated document tree; exact search query/count state.

**Commit:** `feat(ui): complete cinema membership support offers and policy pages`.

### P14 — Isolate ancillary recruitment coverage

**Dependency:** cinema phases P3–P13. **Size:** small. **Reference:** 42 only.

The folder genuinely contains this separate portal capture. Account for it without making it the product. Keep its route isolated and linked only from relevant support/footer destinations.

- If retaining a local representation for source coverage, reproduce only the captured masthead, cinema-interior banner, search/location/industry bar, six featured vacancies, and pagination.
- Preserve source green search action and banner-led composition; the existing invented navy hero is not source-accurate.
- Remove added CV-upload/application workflow from corrective scope because its design was not supplied. Captured apply links remain deliberate ancillary destinations; no external submission.
- Test that `/` still renders cinema home and that this route cannot alter cinema navigation or booking state.

**Gate:** one secondary screen accounted for; zero recruitment content in cinema homepage or main purchase journey.

**Commit:** `fix(ui): isolate ancillary recruitment from cinema UX`.

### P15 — Fidelity, accessibility, formatting, and final evidence

**Dependency:** all required phases. **Size:** large.

1. Reconcile all 55 audit rows with components, screenshots, interactions, content assertions and remaining deviations. An `h1`/HTTP 200 is not visual acceptance.
2. Compare source and app at 1440/1280px, including top/middle/bottom, tabs, overlays and expanded panels. Freeze clocks/carousels and mask only genuine variable/private fields.
3. Inspect hero geometry, widths/column ratios, section order, typography, card dimensions, colors, spacing, button placement, image crop and modal anatomy. Do not blindly regenerate baselines to hide differences.
4. Review 768/390/360px adaptations, local scrolling, text readability, totals, consent, and touch targets.
5. Check keyboard navigation/focus, dialog Escape/restoration, radio/checkbox labels, seat availability semantics, disabled actions and errors.
6. Test complete cinema journeys from home, movie and cinema entry points; refresh/back; session reset; sold/grouped/maximum seats; concessions; voucher/Stars states; consent; provider return; expiry; cancellation.
7. Assert exact source values/counts: 24 products, seven concessions, five source providers, 16/28/5 movie shelves, 15 list rows, profile credits, gallery positions, H7/140,000 checkpoint.
8. Test loading/empty/error/missing media without unrelated entity fallbacks or stale choices.
9. Verify no saved HTML requests, no generated snapshot imports, no parser/generic DOM renderer, no captured personal information or payment tokens in runtime code.
10. Remove obsolete helpers/pages/generated fixtures and content-extraction scripts once imports migrate. Keep history in git rather than two active implementations.
11. Run Prettier check, TypeScript/build, meaningful targeted tests, browser suite and visual review. Update README, route map, adapter/mock boundaries and missing-source limitations.
12. Commit final evidence and ensure the working tree is clean. State what remains mocked and every unresolved reference deviation precisely.

**Gate:** every required source row has evidence; cinema journey works; no unrecorded major visual mismatch; formatting/build/tests pass; backend unchanged.

**Commit:** `test(ui): validate cinema fidelity and complete phase evidence`.

## 7. Dependencies and milestones

```mermaid
flowchart TD
  P0[0 Audit and plan] --> P1[1 React architecture]
  P1 --> P2[2 Cinema shell]
  P2 --> P3[3 Cinema home and shelves]
  P3 --> P4[4 Movie details]
  P4 --> P5[5 Booking selection]
  P5 --> P6[6 Seat map]
  P6 --> P7[7 Concessions]
  P7 --> P8[8 Payment and MoMo]
  P5 --> P9[9 Cinema pages]
  P9 --> P10[10 Premium and U22]
  P2 --> P11[11 CineTag]
  P4 --> P12[12 Editorial and people]
  P12 --> P13[13 Membership and support]
  P8 --> P14[14 Ancillary coverage]
  P10 --> P14
  P11 --> P14
  P13 --> P14
  P14 --> P15[15 Final visual and functional QA]
```

- **Milestone A:** cinema home, shelves, active/archive movie detail.
- **Milestone B:** full cinema booking, confirmation and provider preview.
- **Milestone C:** venues, experiences, merchandise, editorial, membership/support.
- **Milestone D:** ancillary source accounted for and every reference visually/functionally verified.

This dependency graph is an implementation order, not authorization for extra agents, deployment, publication, or backend changes.

## 8. Formatting and code-review rules

- Keep Prettier settings: no semicolons, single quotes, print width 100, trailing commas.
- Add `format:check` and run it at every phase gate. Ignore original HTML, downloaded assets, build output and generated review screenshots.
- Formatting does not replace decomposition. Extract cohesive sections and repeated components; no compressed one-line page JSX.
- Keep fixtures, domain types, state/reducers, adapters and components separate. Domain modules must not import React UI to obtain data.
- Prefer names such as `ConcessionCard`, `ShowtimeButton`, `CinemaHero`, `MemberBenefitsTable`. Avoid snapshot-index driven page rendering.
- No side effects inside state-updater callbacks. Keep persistence/event handling in deliberate effects/actions.
- Use stable IDs, explicit unavailable states, exhaustive booking transitions and typed entity relationships. Avoid broad casts over generated documents.
- Make date/currency helpers deterministic; quote values and availability belong to adapters for future integration.
- Review links versus buttons, image alternatives, focus, error associations, and action disabled states.
- Inspect staged diffs; commit only the intended phase scope.

## 9. Completion record

P1–P15 are implemented with one commit per phase. See [ui_phase_checklist.md](ui_phase_checklist.md) for the commit ledger and phase checks, and [ui_final_evidence.md](ui_final_evidence.md) for all 55 source states, screenshot locations, final validation and deliberate demo/source limitations. The final full browser suite passes 178 tests; TypeScript/Vite and formatting checks pass. Backend integration remains outside this UI plan.

For each phase record: source IDs, components, visual comparisons, executed tests/results, missing-source limitations, and commit hash. Final reporting must distinguish real UI behavior, local simulations, backend integration work, and remaining fidelity gaps.
