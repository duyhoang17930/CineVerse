# CineVerse UI Implementation Plan

**Target:** Responsive cinema platform UI in React, TypeScript, and Tailwind CSS  
**Reference set:** 55 HTML snapshots in requirements/ui_html  
**Plan scope:** Frontend pages, shared visual system, client-side interactions, mock data, and integration seams for the existing microservices

## 1. Executive summary

Build one React application with feature modules for the user-facing domains represented in the HTML. Reuse layouts and components for repeated page patterns, and represent booking snapshots as states of one flow. Keep the UI independent from internal service topology: a shared HTTP layer and domain adapters should call the platform's existing browser-facing API entry point, such as its gateway or BFF, once that contract is identified.

The workspace currently contains reference requirements but no application source, service implementation, API gateway configuration, or API contracts. Begin with an architecture inventory and a UI scaffold. Until service contracts are available, drive screens through typed fixtures and mock adapters. The user should still be able to navigate and operate the visible UI while data is mocked.

The captured pages imply these main product areas:

1. Cinema discovery: home, movie catalogue, movie detail, cinemas, schedules, and premium experiences.
2. Editorial and reference content: reviews, blogs, monthly film features, movie database, people directories, and profiles.
3. Commerce and offers: promotions, U22/IMAX information, booking concessions, and CineTag products.
4. Booking and payment: location/film/show selection, seats, combos, payment, review, and a MoMo-style handoff.
5. Company and support: membership guidance, FAQ, feedback, legal pages, company information, and services.
6. Careers: a separate job portal page with its own navigation and filters.

## 2. Scope and constraints

### Included

- React components and route-level screens for every page family found in the 55 snapshots.
- Desktop, tablet, and mobile layouts.
- Shared navigation, page shells, cards, forms, selectors, gallery controls, status indicators, and empty/loading/error states.
- Frontend state for search, filters, tabs, booking selections, add-on quantities, voucher entry, payment selection, and cart indicators.
- Typed UI view models, fixture data, mock adapters, and clearly isolated real API adapter seams.
- Visual reproduction of the saved MoMo and careers screens as separate UI experiences.

### Excluded

- Microservice implementation, data persistence, database changes, API gateway changes, payment processing, and real job application submission.
- Guessing endpoint URLs, service names, DTOs, authentication requirements, or transaction semantics.
- Treating a local “success” message as proof that a booking, feedback submission, or payment was persisted.

### Observed repository state

- requirements/ui_html contains 55 HTML files.
- No frontend source, package manifest, service source, architecture diagram, service catalog, gateway configuration, or API schema is currently visible under the workspace root.
- Many images are embedded in the HTML as data URLs. The snapshots do not provide a separate image asset folder.
- The primary cinema pages share a recognizable visual language: Nunito Sans, orange accents, white and neutral surfaces, movie artwork, and repeated site chrome. The careers and MoMo pages have separate presentation.
- Several duplicate-looking filenames are actually different views or states: membership tabs, five CineTag categories, venue experience pages, and sequential booking captures.

The domain names in this plan describe frontend responsibilities. They are not claims about the deployed microservices' exact names or ownership.

## 3. Microservices-aware frontend architecture

### 3.1 Request path

Preferred UI request path, subject to confirmation against CineVerse architecture documentation:

~~~mermaid
flowchart LR
  U[Browser] --> R[React application]
  R --> D[Feature pages and domain adapters]
  D --> H[Shared HTTP and session layer]
  H --> G[Existing public API gateway or BFF]
  G --> M[Movie and catalogue services]
  G --> C[Cinema and schedule services]
  G --> B[Booking services]
  G --> O[Offer, membership, and commerce services]
  G --> P[Payment integration]
  G --> E[Editorial and support services]
~~~

If CineVerse exposes a different browser-facing API arrangement, follow that established pattern. Keep internal service locations out of page code and environment-specific configuration.

### 3.2 Frontend layering

1. **Routes and layouts** decide which page is displayed and which shared shell it uses.
2. **Feature pages** compose domain components and select the appropriate presentation state.
3. **Domain adapters** load data and translate service-facing contracts into UI view models.
4. **Shared HTTP/session layer** supplies the configured public API base, session credentials according to the platform's auth convention, common headers, cancellation, and error normalization.
5. **Mock adapters** provide fixture-backed results with the same interface while service contracts are unavailable.

Page components should receive UI-ready models rather than raw service responses. This keeps service schema changes from propagating through card markup and makes mock-to-real switching local to the adapter layer.

### 3.3 UI domain and service integration matrix

| Frontend domain | Page families | UI data/actions | Integration notes to confirm |
|---|---|---|---|
| Movies | Home shelves, now showing, coming soon, IMAX, movie library, movie details, search | List/search/filter movies; show details, ratings, age labels, people, posters, trailers, and links to showtimes | Search parameters, list pagination, image fields, rating semantics, movie status and age-rating enums |
| Cinemas and schedules | Cinema details, city/cinema selectors, schedules, special cinemas, amenities, ticket information | Load branches, addresses, experience labels, schedules, dates, prices, gallery media, and amenity locations | City/branch identifiers, schedule date/timezone conventions, price source, amenity ownership |
| Booking | Booking steps, seat map, order summary, confirmation | Create/resume draft, load seat state, submit seat choices, review quote, confirm/cancel/expire UI | Session lifecycle, authoritative seat state, price quote, idempotency, hold expiry, retry and resume behavior |
| Concessions | Booking food/combo step | Load product choices, render quantity controls, update visible order | Which service owns booking combos and whether choices affect booking quote |
| CineTag commerce | Category pages, product cards, cart indicator | Load category products, change visible quantity/cart state, show product detail entry point | Product catalogue/cart contract and whether this is a separate commerce service |
| Promotions and membership | Offer list/detail, U22 information, membership tabs, voucher step | Display offer rules, eligibility, dates, member state, and voucher application result | Eligibility source, voucher validation result shape, member Stars and pricing display rules |
| Identity | Header profile, login/register entry points | Display signed-in/signed-out shell and user-facing prompts | Existing auth flow, cookie/token handling, session expiry and sign-in return URL |
| Payments | Payment selection and MoMo return/handoff | Show allowed methods, payment instructions, QR state, expiry, and return state | Which public payment flow is used; redirect/return contract; provider owns transaction outcome |
| Editorial and people | Reviews, blogs, monthly feature, people directory/profile | Render article/profile content, filters, related content and engagement counts | CMS/domain ownership, rich text/image format, moderation state if comments are interactive |
| Support and feedback | FAQ, feedback, policies, company, Sale & Service | Render content and form feedback states | Whether feedback is submitted via a public service or external portal |
| Careers | Job filters/listings | Search and filter job cards, display application links | Snapshot points at a separate careers portal; confirm whether it remains external or is reproduced locally |

Before wiring any adapter, inspect the actual service catalog/API contracts and record the confirmed mapping. Where one page combines multiple domains, use a screen-level composition of independent adapters or an existing aggregation endpoint; do not invent a new backend aggregator as part of this UI task.

### 3.4 Service boundaries and browser behavior

- The browser should use only the platform's documented public API path. It should not call private microservice hostnames directly.
- Do not make a UI feature responsible for a cross-service transaction. Booking orchestration belongs behind the booking-facing contract; the browser presents steps, selections, progress, and returned status.
- Separate draft UI state from confirmed service state. A highlighted seat is a current selection; a confirmed hold or purchase is whatever the booking/payment contract says it is.
- A failed home-page promotions request should leave movie content visible. A failed editorial panel should not block the quick booking panel.
- Normalize technical errors in the shared layer, then show concise feature-level recovery actions: retry, change selection, return to booking, or sign in.
- Do not expose internal hostnames, stack traces, correlation IDs, or service names in visible UI copy.
- Keep telemetry, request IDs, and auth mechanisms consistent with existing platform conventions rather than adding a parallel frontend-specific scheme.

### 3.5 Contracts, adapters, and fixtures

- Prefer published API schemas. Use generated request/response types if that is the project convention; otherwise define contract-aligned types in one place.
- Map external DTOs into frontend view models such as MovieCardViewModel, CinemaViewModel, ShowtimeViewModel, and OfferViewModel.
- Keep fixture data out of components. Components receive props or feature state and do not import mock JSON directly.
- Define an adapter interface per feature and provide both a mock implementation and a real implementation behind that interface.
- Fixtures should cover successful content plus important empty, unavailable, expired, and validation-error states.
- Mark fixture-derived content clearly in development UI where confusion with real booking/payment state is possible.

## 4. Product route map

Routes below are proposed frontend routes. Existing public URL conventions and incoming links should take precedence once known. Use stable slugs and query parameters for filters, search terms, selected dates, and deep links where appropriate.

| Route | Page responsibility and captured content |
|---|---|
| / | Main cinema landing page with hero carousel, quick booking, film shelves, reviews/blog, promotions, and online-booking callout |
| /search?q=... | Search query, results, and the captured no-results presentation |
| /movies/now-showing | Current releases, region selector, poster grid, ratings, age labels, buy and trailer actions |
| /movies/coming-soon | Upcoming releases with the same movie card system and upcoming-state labels |
| /movies/imax | IMAX movie shelf and format explanation |
| /movies/library | Broad film catalogue with filters for type/status, genre, country, year, and sort |
| /movies/:slug | Film facts, synopsis, gallery/trailer, cast and crew, showtimes by cinema, related editorial; include Án Mạng Karaoke and Cua Lại Vợ Bầu |
| /cinemas | Branch discovery and region/cinema selection |
| /cinemas/:slug | Branch overview, address, hotline, movie/date schedule, showtimes, price/details tabs; include Nguyễn Du, CineX Thiso Mall Sala, and AEON Mall Thanh Khê |
| /special-cinemas | Premium cinema directory with technology and experience groupings |
| /amenities/:slug | Feature and photo gallery, experience tabs, description, benefits, supported branches, and booking action; include Boulevard Lounge, Cine de Play, CineMunch Eatery, Didim Playground, and Parc Mall detail |
| /ticket-prices/u22 | Region/cinema selection, U22 prices and combos, eligibility, terms, and related movie shelf |
| /ticket-prices/imax | IMAX explanation and IMAX movie shelf |
| /promotions | Promotion feed/list |
| /promotions/:slug | Promotion hero, validity and eligibility copy, terms, related offers |
| /services | Sale & Service cards for advertising, venue rental, ticket vouchers, and gift vouchers |
| /reviews | Review listing with classification, status, sort filters, and article cards |
| /reviews/:slug | Review article, lead image, body, like/share counts, related review/blog cards |
| /blog | Editorial library list |
| /blog/:slug | Article detail with related content |
| /movies/monthly, /movies/monthly/:slug | Monthly film-feature listing and article detail |
| /people/actors, /people/actors/:slug | Actor directory, popularity/country filters, profile, images, filmography; include Trấn Thành |
| /people/directors, /people/directors/:slug | Director directory, popularity/country filters, profile, images, filmography; include James Wan |
| /cinetag/:category | Five category pages: Movie-verse, Fan Wibu, Inner Child, #Yolo, Hè Đa Sắc |
| /membership/:tab | Membership rules, benefits, and usage guide tabs |
| /support | FAQ categories and expandable question/answer content |
| /feedback | Contact/feedback form with validation and submit states |
| /about | Company description and image/content sections |
| /legal/terms, /legal/operation, /legal/privacy | Long-form legal documents with section navigation and readable hierarchy |
| /booking | Booking state machine across location/film/show, seats, food, payment, and review |
| /payment/momo | Captured MoMo order summary and QR instructions as a payment presentation state |
| /careers | Job portal layout, location/category filters, keyword search, jobs list and apply entry points |

### 4.1 Main navigation and page links

- Header navigation: Phim, CineTag, Góc điện ảnh, Sự Kiện, Rạp/Giá vé, Rạp Đặc Biệt.
- Header utilities: search, member/account menu, ticket/booking shortcut, U22/gift/promotional shortcuts where shown in the references.
- Movie cards link to movie detail or the booking flow. “Mua vé” should carry movie context where the route allows it.
- Cinema cards link to branch schedules. Showtime actions carry cinema, date, film, and time context into booking.
- Editorial cards link between listing and article pages, with related-content links retained.
- Footer links to company, support, policy, editorial, services, and careers pages.

## 5. Detailed page specifications

### 5.1 Home and search

**Home composition, in vertical reading order:**

1. Shared header and hero/banner carousel with previous/next indicators.
2. Quick-booking widget with the visible sequence: choose film, cinema, date, and showtime.
3. Now-showing film shelf with status tabs/region control, poster cards, and show-more action.
4. Editorial modules for movie reviews and blog content.
5. Promotion banners/cards.
6. Additional movie or campaign shelves and online-booking callout.
7. Shared footer.

Build each shelf as a reusable section that can show skeleton, content, empty state, or a small retry affordance independently. Carousel controls need keyboard support and pause/reduced-motion behavior. Search must retain the query and support results and the captured empty result state.

### 5.2 Movie browse and detail

**Browse pages** reuse one listing template. Keep filters visible on desktop and allow a compact filter drawer on mobile. Show active filters as removable chips. Sorting, paging, and region changes should visibly update fixture results before live integration.

Each movie card should have a consistent poster aspect ratio, title, optional rating, age classification, and context-aware actions. Do not make the full card and its buttons produce conflicting nested click behavior.

**Movie detail** should include:

- Poster/backdrop and title/facts block: age rating, duration, release date, rating/vote count, country, genre.
- Director and cast links to profile pages.
- Synopsis with a reasonable text expansion control if long.
- Image gallery and trailer entry point.
- Cinema/date/showtime group with a booking action.
- Related films and editorial cards.
- Loading/unavailable UI for missing film details or no scheduled showtimes.

### 5.3 Cinema and schedule

Cinema overview cards and cinema detail pages share an address/contact presentation. The detail page includes:

- Branch name, address, hotline, and region/cinema selectors.
- Date strip with selected date and adjacent dates.
- Film list or film selector.
- Showtimes grouped by film and/or format.
- Tabs or sections for schedule, ticket price, and detailed cinema information.
- Booking action per showtime.

Showtime controls need selected, unavailable, and loading states. A schedule refresh or date change must clear an invalid selected showtime. On mobile, retain horizontal scrolling for dates and showtimes without hiding the active selection.

### 5.4 Special cinemas and amenities

The special cinema directory groups branch cards and experience families. Include the captured labels for IMAX with Laser, Onyx x Dolby Atmos, and the hall/experience offerings (Romántico, Lagom, Aqualis, Laurus, Cine de Kids, Boulevard Lounge, Cine de Play, CineMunch Eatery, Didim Playground).

Amenity detail pages share:

- Category tabs.
- Large selected gallery image with numbered/thumb navigation.
- Branch locations and addresses.
- Description and benefit list.
- Booking CTA.
- Gallery state that remains understandable with keyboard and screen-reader use.

The captured Parc Mall detail uses a hall/amenity selector and a larger numbered image gallery; implement it with the same gallery primitive and page-specific data.

### 5.5 Ticket prices and promotions

The U22 page needs region and cinema selectors, pricing/combos presentation, eligibility rules, conditions, and related film cards. Conditions should remain readable and should not be visually lost inside a dense card.

The IMAX page needs the IMAX film shelf plus explanatory content. The promotion list and detail pages need a clear hero image, offer title, short summary, full conditions, and related offers. “Sale & Service” is an information/lead page with service cards.

### 5.6 Editorial, people, and film database

Use a shared editorial card and article template for review, blog, and monthly-feature content. Support long-form images and headings, metadata, share/like display, related content, and a return-to-list link. The references include a review of Án Mạng Karaoke, a Shang Chi article, and a monthly October horror feature.

The film database, actor list, and director list are catalogue patterns with different card content and filters. Actor/director details add biography facts, image sections, and filmography cards. Include cross-links between people and film details.

### 5.7 CineTag shop

Implement category navigation for the five captured categories and a consistent product grid. Product cards contain image, product title, price, detail action, and add-to-cart action. Quantity/cart count updates are client-side presentation state until the commerce/cart contract is confirmed. Provide an accessible cart confirmation (toast or drawer) and avoid implying checkout completion when only a local fixture was updated.

### 5.8 Membership, support, legal, and feedback

Membership uses three content tabs (rules, benefits, guide) and shared account entry points. FAQ should make categories and question/answer expansion clear. Company and legal pages use a narrow reading column, strong heading hierarchy, and working in-page section links for long documents.

Feedback form fields in the snapshot are name, email, and phone plus a message area. Define required/optional fields from the eventual form contract; until then, keep validation minimal and fixture-driven. Show inline errors, submit progress, success, and retryable failure.

### 5.9 Careers portal

The careers snapshot has a distinct navigation system and filters for keyword, location, and job category. Reproduce the visible job-listing experience as a separate layout, with a clear application action. Confirm whether links should stay on an external careers domain or use a local route. Do not imply an application was submitted if the action only opens a link or local confirmation.

### 5.10 MoMo payment presentation

The payment snapshot contains order information, provider, order identifier, shipping fee, description, amount, expiration, QR instructions, help, and return controls. In fixture mode, use clearly synthetic order data and a placeholder QR asset. In integrated mode, display only provider/payment state supplied through the approved payment return flow. Never fabricate a paid state locally.

## 6. Shared components and ownership

| Component | Responsibilities | Likely feature owner |
|---|---|---|
| SiteHeader / MobileNav | Primary navigation, search entry, account/ticket shortcuts, responsive menu | App shell |
| SiteFooter | Company, editorial, help, service, contact, and legal links | App shell |
| Breadcrumbs / PageHeading | Location in hierarchy, title, optional intro/actions | Shared UI |
| MovieCard / MovieGrid | Poster, title, status, age/rating, buy/trailer controls | Movies |
| ArticleCard / ArticleBody | Editorial listing, metadata, related links, long-form blocks | Editorial |
| PersonCard / FilmographyGrid | Profile navigation and film credits | People |
| CinemaCard / ScheduleGroup | Branch details and showtime selection | Cinemas |
| AmenityGallery | Selected image, thumbnail/index controls, responsive layout | Cinemas/experiences |
| OfferCard / ProductCard | Promotion and merch presentation | Promotions/commerce |
| FilterBar / FilterDrawer | Searchable filters, active chips, clear-all | Feature-owned data |
| DateStrip / ShowtimeButton | Date and session selection states | Cinemas/booking |
| BookingStepper / OrderSummary | Step progression and accumulated order information | Booking |
| SeatMap / SeatLegend | Accessible seat status and selection | Booking |
| QuantityControl | Increment/decrement combo/product quantities | Booking/commerce |
| VoucherEntry / PaymentOption | Promotion code and payment choice presentation | Booking |
| FormField / FormStatus | Labels, validation, submit/loading/success/error UI | Shared UI |
| Skeleton / EmptyState / ErrorPanel | Per-section loading and recovery states | Shared UI |

Keep visual primitives in shared UI; keep domain rules and data selection inside features. Shared components should not make service calls.

## 7. Client-side models and interaction state

Use view models designed for presentation rather than copying service DTOs into React components. Exact fields and identifiers must follow the real contracts when discovered.

Illustrative UI model shapes:

~~~ts
type MovieCardViewModel = {
  id: string;
  slug: string;
  title: string;
  posterUrl: string;
  ageRating?: string;
  score?: number;
  status: "now-showing" | "coming-soon";
};

type ShowtimeViewModel = {
  id: string;
  cinemaId: string;
  movieId: string;
  startsAt: string;
  format?: string;
  availability: "available" | "limited" | "unavailable";
};

type BookingDraft = {
  cityId?: string;
  cinemaId?: string;
  movieId?: string;
  showtimeId?: string;
  seatIds: string[];
  concessionQuantities: Record<string, number>;
  voucherCode?: string;
  paymentMethod?: string;
  currentStep: "selection" | "seats" | "concessions" | "payment" | "review";
};
~~~

Use domain-specific state for independent filters and drawers. Keep the booking draft in one booking context/reducer or equivalent state owner, rather than passing a long chain of unrelated props or duplicating totals across steps. Totals shown in fixture mode can be derived from fixture pricing; after integration, use the server's quote as the displayed authoritative total.

Persist only what the project convention allows. A resumable booking may rely on a server session. If UI-only draft persistence is useful for prototypes, clearly separate it from confirmed booking state and clear it on expiry/cancel.

## 8. Booking state machine and UI events

| Step | Entry requirement | Main UI events | Exit/validation |
|---|---|---|---|
| Film/cinema/show | None | Choose city, cinema, movie, date, session | Require a complete selection before continuing |
| Seats | Valid session/showtime | Select/deselect available seats; change showtime if allowed | Require at least one eligible seat; refresh state when session changes |
| Concessions | Valid seat selection | Add/remove combos and quantities | Optional step; preserve quantities when navigating backward |
| Payment | Valid booking draft | Enter/apply voucher, choose available payment method, acknowledge terms | Show validation and refreshed quote; keep failure recoverable |
| Review/confirmation | Valid quote/payment selection | Review order, edit prior step, continue to payment/confirmation | Clearly distinguish pending, confirmed, failed, and expired states |
| MoMo return | Provider handoff state | Return, retry, or view status | Render only the status returned by the payment contract |

Booking sequence represented in the captures:

1. Initial booking with city selection.
2. City selected and film list shown.
3. Film selected with dates and showtimes.
4. Seat map with alternate showtimes and a large numbered seat grid.
5. Combo selection with recommendations, descriptions, prices, and quantities.
6. Voucher and payment-method list.
7. Expanded booking/payment information and confirmation details.
8. Separate MoMo-style QR page.

Keep the stepper available throughout the flow. Show current selections in a compact order summary. On mobile, allow the summary to expand from a bottom panel. If the server says the showtime or seats changed, preserve the rest of the draft and explain exactly which selection needs attention.

## 9. API-state and recovery design

Each data-backed region should have explicit UI states:

- **Initial/loading:** skeletons sized like the final content to reduce layout shift.
- **Loaded:** content with the current filters/selections represented.
- **Empty:** useful copy and an action to clear filters or return to a broader listing.
- **Unavailable:** a concise explanation and retry action for that section.
- **Stale:** show prior content while refreshing where safe; indicate if schedule/seat data is refreshing.
- **Unauthorized/session expired:** prompt the project's documented sign-in or resume behavior.
- **Booking expired:** stop further selection and show return/restart actions.
- **Payment pending/failed/canceled:** distinguish statuses and give the next supported action.
- **Form validation:** field-level errors with focus moved to the first invalid field where appropriate.

Do not use one full-screen error boundary for independent sections on the home page. Use page-level fallback only when the page cannot render without the missing data.

## 10. Visual system, assets, and responsive rules

### 10.1 Design tokens

- Use Nunito Sans as the primary font for the Galaxy-facing UI, based on the repeated styles in the snapshots.
- Define brand accent tokens from sampled orange colors in the embedded styles (for example the orange family around #F58020 and #FD841F), then confirm visual matches against the references.
- Define neutral tokens for page/background surfaces, cards, borders, primary/secondary text, disabled state, and focus rings.
- Define a consistent content width, card radius, image ratios, section spacing, and elevation. Prefer shared Tailwind utilities/tokens over scattered one-off values.
- Keep the careers and payment layouts visually isolated if their references use different typography or color systems.

### 10.2 Asset extraction

1. Enumerate all image sources and alt text across the HTML snapshots.
2. Decode embedded data URLs into local files, retaining original dimensions and format where useful.
3. Deduplicate identical assets using content hashes.
4. Name files by content plus stable slug (movie, venue, offer, person, or product), not by opaque source position.
5. Maintain an asset manifest with local path, original alt text, source snapshot, and intended usage.
6. Use local assets in the app and provide a neutral fallback for missing or invalid images.
7. Keep decorative images from being announced; preserve descriptive alt text for posters, people, products, and venue/gallery images.

### 10.3 Responsive behavior

- **Wide desktop:** full navigation, multi-column movie/product grids, editorial sidebars where shown, split details/summary layouts.
- **Tablet:** compact navigation, fewer grid columns, scrollable category/date strips, collapsed secondary filters.
- **Mobile:** collapsible navigation, one/two-column cards, full-width controls, stacked detail sections, bottom-expandable booking summary.
- The seat grid and long cinema schedule must remain navigable on small screens through horizontal scroll with clear row/column context.
- Do not shrink tap targets to preserve desktop density. Ensure visible selected and disabled states.
- Long Vietnamese titles, addresses, legal headings, and contributor names must wrap without overlapping controls.

### 10.4 Accessibility and content

- Use semantic landmarks and heading levels; each route should have a single clear page heading.
- Use buttons for actions and links for navigation. Provide accessible names for icon-only controls.
- Ensure keyboard operation for menus, tabs, galleries, carousels, accordions, seat selection, and dialogs.
- Provide visible focus, sufficient text/control contrast, and labels that remain visible when fields are filled.
- Respect reduced-motion preferences for carousels and transitions.
- Format local dates and VND consistently. Keep Vietnamese language and diacritics intact throughout route labels, mock content, and form messages.

## 11. Suggested code organization

~~~text
src/
  app/
    routes/                 route table and route-level error handling
    layouts/                cinema, booking, payment, careers shells
    providers/               API/session/booking state providers
  api/
    config/                  public API base and environment parsing
    http/                    shared request and error normalization
    contracts/               generated or contract-aligned types
    adapters/                domain interfaces and implementations
    mocks/                   mock adapter data and behavior
  components/
    navigation/
    cards/
    forms/
    feedback/
    media/
    booking/
  features/
    home/
    search/
    movies/
    cinemas/
    booking/
    concessions/
    promotions/
    membership/
    editorial/
    people/
    cinetag/
    support/
    company/
    careers/
  data/                      typed local fixtures, separated by domain
  assets/                    extracted reference media and manifest
  styles/                    Tailwind entry, tokens, exceptional CSS
~~~

A feature should own its route page, domain-specific subcomponents, view models, state transitions, and adapter interface. The shared component layer should own reusable appearance and accessibility behavior. Avoid a single oversized page component for each section and avoid one generic component with many unrelated boolean flags.

## 12. Delivery phases and concrete outputs

### Phase 0 — Architecture and route inventory

- Confirm all 55 snapshots are indexed by page family and captured state.
- Inspect architecture/service docs when available.
- Record the documented public API entry point, service contract sources, auth/session convention, and any external domains.
- Produce a confirmed UI-domain-to-contract mapping or record which mappings remain unknown.
- Preserve mock adapters for unknown contracts.

**Output:** route/content inventory and microservice integration checklist.

### Phase 1 — React application foundation

- Establish the React + TypeScript app using repository conventions or an agreed scaffold.
- Add Tailwind, global font setup, route handling, shared layouts, environment parsing, and a not-found page.
- Create placeholder routes for every route family so internal navigation can be wired early.
- Add app-level error handling that reports a safe message and permits navigation back.

**Output:** running shell with all route placeholders and layout variants.

### Phase 2 — Design system and reference assets

- Extract and deduplicate embedded logos, posters, banners, product images, profile images, and cinema galleries.
- Create asset manifest and fallback imagery.
- Implement header, mobile navigation, footer, breadcrumbs, page title, buttons, form controls, tags, card shells, tabs, dialogs, toasts, and skeletons.
- Define Tailwind tokens and responsive grid primitives.

**Output:** shared visual primitives and local asset library.

### Phase 3 — Discovery and content pages

- Implement home and search.
- Build movie listing templates and movie detail.
- Build film database, actors/directors listing and profile templates.
- Build reviews/blog/monthly listing and detail templates.
- Populate UI from fixtures shaped as view models.

**Output:** clickable browsing experience from home through movie/editorial/person details.

### Phase 4 — Cinema discovery and offers

- Implement cinema directory/details and showtime schedule.
- Implement special cinema and amenity pages/galleries.
- Implement ticket price information, offers, offer detail, and Sale & Service.
- Connect movie/cinema/showtime selections to booking entry points.

**Output:** full cinema discovery and promotion navigation.

### Phase 5 — Booking and payment presentation

- Implement booking context/state machine and the five-step shell.
- Implement city/movie/cinema/date/session selection, seat map, combo selection, voucher and payment choice, review, and MoMo presentation.
- Implement all captured selected/unselected/loading/expired/empty states with fixtures.
- Keep price/availability marked as fixture data until confirmed service integration.

**Output:** end-to-end simulated booking UI with clear mock-state boundaries.

### Phase 6 — Commerce, membership, support, and careers

- Implement five CineTag categories and local cart indicator/drawer.
- Add membership tabs, FAQ, feedback, company/legal pages, and careers page.
- Connect navigation and related-content links across all page families.

**Output:** complete page-family coverage.

### Phase 7 — Contract integration and visual refinement

- Replace mock adapters with documented gateway-facing adapters incrementally by domain.
- Confirm pending/error/empty/auth/session-expiry semantics with actual contracts.
- Review each reference page at desktop, tablet, and mobile dimensions.
- Review keyboard behavior, focus visibility, image alternatives, Vietnamese text wrapping, and cross-route navigation.
- Keep each independent screen section resilient to partial service failures.

**Output:** UI integrated to the established public service contracts and visually reconciled with the snapshots.

## 13. Completion checklist

### Page coverage

- Every family in the route map has a rendered page.
- Repeated snapshots are represented by shared templates and explicit state/data differences.
- The seven booking captures and separate MoMo capture are represented as linked states.

### Microservices integration

- Domain adapters use documented public contracts only.
- Internal service URLs and backend DTO assumptions are absent from page components.
- Mock and real adapters share interfaces.
- Booking, seat availability, quote, and payment confirmation are displayed as authoritative only when returned by the documented backend flow.
- Partial domain failure leaves unrelated content usable.

### UI behavior

- Navigation, tabs, filters, search, forms, gallery controls, cart controls, showtimes, seats, combo quantities, vouchers, and payment choices all produce visible UI state changes.
- Each data region has loading, empty, and recoverable error states.
- Booking displays selection, expiry, changed availability, pending payment, cancel, and return states.

### Presentation

- Main cinema pages share a consistent header/footer and visual token system.
- MoMo and careers layouts retain their distinct visual structure.
- Layouts work at desktop, tablet, and mobile sizes.
- Vietnamese copy and VND formatting remain readable.
- Keyboard access, focus, labels, and image alternatives are present.

## 14. Architecture decisions to confirm before live integration

These are discovery items, not blockers for fixture-backed UI work:

1. Which browser-facing API entry point should the SPA use: gateway, BFF, or another documented edge?
2. Which published contracts or generated client types are authoritative?
3. Which domain owns cinema schedules, ticket prices, booking combos, offers, member Stars, and CineTag cart state?
4. How does identity/session state reach browser requests, and what is the expected sign-in return flow?
5. What are booking-session creation, seat-hold, quote, expiry, retry, and cancel semantics?
6. Which payment methods are enabled by market/environment, and how does the UI receive pending/success/cancel/failure status?
7. Should careers and MoMo remain external destinations or be rendered inside CineVerse routes?
8. Which analytics, logging, localization, and accessibility conventions already exist in the frontend platform?


## Implementation follow-through (2026-10-27)

The additional implementation is organized into committed delivery phases:

1. `8db507d`: inventory and explicit mapping of all 55 snapshots; local fonts/assets, white navigation, account dialogs, and shared presentation components.
2. `c1a917c`: complete captured content/catalog records, membership/legal/article pages, galleries, movie details, and merchandise cart.
3. `0993786`: modular booking/payment flow and careers interactions, including persistent draft, countdown, confirmation dialog, and provider-specific return.
4. `4955bb9` React architecture correction: remove legacy monolithic pages and the generic HTML-tag renderer; use explicit typed editorial components, readable formatted React feature modules, and lazy route loading.
5. Verification/documentation: production build and Playwright coverage of all 55 reference routes plus interaction scenarios. See `ui_coverage.md` and the root README for scope and reproducible commands.

The user's React-only implementation requirement takes precedence over earlier ideas about reusing saved page markup. No saved HTML is rendered at runtime. Only editorial text and image/product/catalog data are imported offline. Backend microservices are unchanged; the public gateway adapter remains the integration boundary.

Final verification: `npm run build` passed without bundle-size warnings; all 59 Playwright UI tests passed against the production preview.
