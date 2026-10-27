# CineVerse UI Implementation Plan

## 1. Goal and scope

Implement the screens represented by the 55 saved HTML snapshots in `requirements/ui_html` as a responsive React and TypeScript UI styled with Tailwind CSS. Organize the frontend around the product domains it presents, while integrating through CineVerse's existing microservices architecture.

This plan covers frontend structure, presentation, navigation, client-side state, and the API integration seams needed by the UI. It does not include microservice implementation, database changes, payment processing logic, or other backend work. Until API contracts are available, use typed fixtures and mock adapters so page components can be built without inventing service behavior.

## 2. Repository and reference findings

- The workspace currently contains `requirements/ui_html` and its 55 HTML snapshots. No frontend source, microservice source, API gateway configuration, service catalog, or API contract is present in the workspace.
- The snapshots include the Galaxy Cinema site, a sequence of booking states, a MoMo payment page, and a separately styled careers portal. Repeated titles mostly represent tabs, selected states, or later steps in a flow rather than unique page templates.
- Most pages share a Galaxy site shell. The cinema pages use Nunito Sans, warm orange accents, and white, charcoal, and gray surfaces. The HTML contains embedded styles and many images encoded as data URLs; there is no separate asset directory in the workspace.
- The plan uses domain names below as frontend integration groupings. They are not assertions about the actual names or ownership of CineVerse services.

## 3. Microservices-aware frontend design

### 3.1 Browser-to-service boundary

- Route browser requests through the existing API gateway or a frontend-facing BFF, if CineVerse provides one. Do not place individual internal service hostnames in React components or make the browser discover service topology.
- Centralize base URL, authentication/session handling, request headers, error normalization, and timeouts in a shared HTTP client. Configure environment-specific gateway URLs through Vite environment variables.
- Create one typed client/adapter per UI domain. Each adapter maps gateway responses into stable UI view models, keeping service DTO details out of presentational components.
- Use the project's OpenAPI or other published contracts when available. Generate or maintain request/response types from those contracts. Confirm actual gateway routes, auth behavior, and service ownership before replacing mock adapters; do not infer endpoint paths from the HTML.
- If no gateway/BFF contract exists, record that as an integration dependency. Keep any later endpoint mapping centralized in adapters and environment configuration rather than spreading it across pages.

### 3.2 Frontend domain map

| UI domain | Screens that consume it | Likely UI responsibilities |
|---|---|---|
| Movie catalog | Home movie shelves, now showing, coming soon, IMAX, film library, movie details, search | Search and filter movies; display poster, rating, age classification, cast, synopsis, trailers, and showtime entry points |
| Cinema and showtimes | Cinema directory/details, special cinemas, amenities, schedules, displayed ticket prices | Select city and cinema; show branch information, dates, film schedules, amenities, galleries, and price information |
| Booking | Booking step 1 through confirmation, seat selection, order summary | Hold a booking session, carry selections across steps, show seat availability and totals, handle expiry and recoverable errors |
| Concessions and shop | Booking combos, CineTag category pages, cart indicators | Display products and quantities; update the visible cart/order summary |
| Promotions and membership | Promotions, U22 information, member benefit tabs, voucher selection | Display eligibility and offer details; collect voucher selection and member-facing state |
| Editorial and people | Reviews, blog, monthly features, actors and directors | Display article and profile content, filters, related items, likes/share counts, and filmography |
| Identity | Header/account state and member entry points | Display signed-in or signed-out UI using the project's existing auth/session contract |
| Payment presentation | Payment selection and MoMo handoff screen | Show available methods, payment instructions, QR state, expiry, and return state from the payment flow contract |
| Support and feedback | FAQ, feedback, policies, company information, Sale & Service | Present help content and feedback form states |
| Careers | Careers page and job listings | Search/filter jobs and present application entry points; treat the captured careers portal as its own UI shell |

This mapping is a UI responsibility map. Verify actual service boundaries against CineVerse's architecture documentation before wiring clients.

### 3.3 Cross-service and failure behavior

- Treat home page shelves as independent data sections so an editorial or promotion outage does not blank the movie content, and vice versa.
- Give each domain query a clear loading, empty, error, retry, and stale-data presentation. Normalize gateway errors once and render user-facing copy at the feature level.
- Avoid coordinating a booking transaction across several services in browser code. The booking UI should call the booking-facing gateway/BFF contract for session creation, seat state/holds, price quote, and confirmation; the server remains authoritative for availability and totals.
- Keep locally selected seats, quantities, and filters as UI draft state. Display server-confirmed booking, price, and payment status distinctly from draft selections.
- Model payment redirects and return/cancel/error states from the payment contract. The MoMo snapshot can be reproduced as a visual state with fixtures; do not simulate a real successful charge.
- Keep a mock implementation behind each API adapter. This lets UI work progress now and allows integration against real service contracts later without rewriting components.

## 4. Application structure

Start with a Vite React TypeScript app and Tailwind CSS because the workspace does not currently contain frontend scaffolding. Use React Router for route-level screens. Keep feature modules grouped by user-facing domain and shared UI components outside those modules.

Suggested source layout:

```text
src/
  app/                 router, route config, providers, top-level layouts
  api/                 HTTP client, gateway configuration, domain adapters
    contracts/         generated or contract-aligned API types
    mocks/             fixture-backed adapter implementations
  components/          shared buttons, cards, inputs, dialogs, skeletons
  features/
    movies/
    cinemas/
    booking/
    concessions/
    promotions/
    editorial/
    people/
    membership/
    support/
    cinetag/
    careers/
  data/                typed local fixtures and content used by mocks
  assets/              extracted logos, posters, banners, venue/product images
  styles/              Tailwind entry, tokens, small layout-specific CSS
```

Suggested shared layouts:

1. **CinemaSiteLayout:** Galaxy header/navigation, breadcrumbs, page container, footer, global notices, and account entry points.
2. **BookingLayout:** booking stepper, session context, cancellation/expiry state, and persistent order summary.
3. **PaymentLayout:** focused payment order summary, QR instructions, countdown, support and return actions.
4. **CareersLayout:** separate navigation, job filters, and job results matching the external portal snapshot.

## 5. Route and page coverage

Use route parameters for content variations and query/state parameters for filters or selected booking state. Keep route slugs readable and stable; actual production URLs can be adjusted to existing backend/deep-link conventions later.

| Suggested route | Screens and content to implement |
|---|---|
| `/` | Hero carousel; quick-booking entry; now-showing, upcoming, and IMAX shelves; editorial/review cards; promotions; online booking callout; shared footer |
| `/search` | Search field, query summary, results grid, and captured zero-results state |
| `/movies/now-showing`, `/movies/coming-soon`, `/movies/imax` | Tabbed listing, region selector, poster grid, age/rating labels, buy/trailer actions, and show-more/pagination state |
| `/movies/library` | Film database listing with genre, country, year, current/upcoming, and sort/filter controls |
| `/movies/:slug` | Movie overview, rating, age, duration, release date, genre, cast/crew, synopsis, gallery/trailer, related editorial, and showtime links; include Án Mạng Karaoke and Cua Lại Vợ Bầu fixtures |
| `/cinemas` and `/cinemas/:slug` | Cinema directory and branch details; support the Nguyễn Du, CineX Thiso Mall Sala, and AEON Mall Thanh Khê snapshots; include address, phone, city/cinema selector, schedule dates, film rows, showtime buttons, ticket prices, and details |
| `/special-cinemas` | Special-cinema cards and technology/experience sections, including IMAX with Laser, Onyx with Dolby Atmos, and the captured hall/experience categories |
| `/amenities/:slug` | Amenity tabs, gallery with image selection, branch/location list, description, features, and booking CTA; cover Boulevard Lounge, Cine de Play, CineMunch Eatery, Didim Playground, and the Parc Mall venue detail |
| `/ticket-prices/u22`, `/ticket-prices/imax` | Region/cinema selectors; U22 fare and combo information, eligibility and conditions; IMAX film shelf and format explanation |
| `/promotions`, `/promotions/:slug` | Offer list, offer detail, image, conditions, validity/eligibility text, and related offers; include the captured buy-one-get-one popcorn/drink offer |
| `/services` | Sale & Service options such as advertising, conference room rental, and ticket/gift vouchers |
| `/reviews`, `/reviews/:slug` | Review filters/list, article body, engagement counts, related reviews, and “more reviews” links |
| `/blog`, `/blog/:slug` | Blog listing, article detail, related posts, and content-heavy long-form layout |
| `/movies/monthly`, `/movies/monthly/:slug` | Monthly feature listing/detail and related film/editorial cards |
| `/people/actors`, `/people/actors/:slug`, `/people/directors`, `/people/directors/:slug` | Popularity/country filters, person cards, profile information, gallery, and filmography; include Trấn Thành and James Wan fixtures |
| `/cinetag/:category` | Five category views, category tabs, product cards, price, detail action, add-to-cart action, and cart count |
| `/membership/:tab` | Membership rules, benefits, and guide tabs/content; include register/login presentation reachable from shared navigation |
| `/support` | FAQ category/navigation and question/answer presentation |
| `/feedback` | Feedback form with name, email, phone, message, validation, sending, success, and error UI states |
| `/about`, `/legal/terms`, `/legal/operation`, `/legal/privacy` | Company overview and readable long-form legal/policy documents with section hierarchy |
| `/booking` | Five-step booking flow described below |
| `/payment/momo` | MoMo-style order summary, QR, expiry countdown, instructions, help, and return state |
| `/careers` | Searchable/filterable job listings, location and category controls, job cards, and application entry point |

## 6. Shared UI components

- **Global shell:** logo, desktop/mobile navigation, dropdowns, search, account controls, booking shortcuts, footer link groups, contact details.
- **Navigation/content:** breadcrumbs, title block, section heading, tabs, pagination, filter chips, dropdown/select, search field, and empty-state panel.
- **Cards:** movie poster, review/article, person, cinema, amenity, promotion, and product cards, with consistent image sizing and optional badges/actions.
- **Forms/feedback:** labeled inputs, error text, inline hints, submit loading state, success/error messages, and confirmation dialog.
- **Media:** responsive hero, image carousel/gallery, poster image, trailer placeholder/action, and accessible alt text.
- **Booking:** progress stepper, seat status legend, seat button, date/showtime selector, combo quantity control, voucher field, payment method option, order summary, countdown, and confirmation panel.
- **Resilience:** skeleton, empty, retry/error, unavailable-section, expired-session, and sign-in-required patterns.

## 7. Booking flow detail

Represent the captured booking pages as one connected state machine rather than separate static pages:

1. **Film / cinema / showtime:** choose city, cinema, film, date, and time. Support the blank initial state and the preselected Đà Nẵng / Án Mạng Karaoke snapshots.
2. **Seat selection:** show screen orientation, labeled seat rows, seat categories, available/selected/unavailable states, showtime changes, and selected-seat total. Keep the grid horizontally scrollable on small displays.
3. **Concessions:** show suggested combos and individual items, descriptions, unit prices, quantities, and updated order total.
4. **Promotion and payment:** voucher entry/apply UI, member Stars balance, payment method options, notices, terms acknowledgement, and order summary.
5. **Confirmation:** show the selected film, cinema, date/time, seats, add-ons, applied promotion, amount, and next action.
6. **Payment presentation:** show the captured MoMo order fields, QR instructions, expiration, help links, and return state.

Use one typed booking draft/session model in the frontend. On integration, treat service-confirmed seat availability, held seats, price quotes, and booking/payment status as authoritative. Preserve recoverable draft state on navigation and display expired/changed-state feedback clearly.

## 8. Visual system and responsive behavior

- Extract embedded image data into named local assets grouped by logo, movie, promotion, person, venue, and product. Maintain an asset manifest with source snapshot and alt text where practical.
- Define Tailwind theme tokens for the orange accent palette, neutral surfaces/text, border colors, focus rings, content widths, typography, and spacing. Keep isolated one-off styles minimal; use small CSS modules/utilities for the dense seat grid or special carousel behavior where Tailwind alone becomes difficult to read.
- Preserve Vietnamese text and accents. Verify wrapping for long movie titles, branch addresses, names, and legal copy.
- Desktop: full navigation, multi-column poster/product grids, split content and sidebar layouts, sticky booking summary where useful.
- Tablet: compact navigation, reduced card columns, scrollable horizontal tabs and date/showtime strips.
- Mobile: collapsible navigation, one/two-column cards, full-width forms, stacked content, horizontally scrollable cinema schedules/seat grid, and a bottom-sheet or expandable booking summary.
- Include semantic headings and controls, keyboard operation, visible focus states, input labels, descriptive image alt text, and reduced-motion behavior for carousels.

## 9. Implementation phases

1. **Architecture alignment:** inspect the microservice/API gateway documentation when available; record actual domain ownership, gateway base URL, auth mechanism, API contract sources, and external-careers/payment boundaries. Keep current UI work contract-independent until then.
2. **Frontend foundation:** create Vite React TypeScript scaffolding, Tailwind setup, router, shared layout shells, and environment configuration for the gateway base URL.
3. **Design system and assets:** extract reference images, define tokens, implement shared navigation/footer, typography, and accessible controls.
4. **Contracts and fixtures:** create UI view models and mock domain adapters for movies, cinemas, booking, concessions, promotions, content, identity, support, and careers. Add real typed gateway adapters only from published contracts.
5. **Core discovery pages:** home, search, film catalog, movie details, cinema details/schedules, and special cinema/amenity pages.
6. **Booking and payment UI:** implement the connected booking steps, session state, order summary, expiration/error states, and payment presentation.
7. **Supporting domains:** promotions/pricing/services, editorial and people pages, CineTag shop, membership, support/feedback/legal/about, and careers.
8. **Integration and visual review:** connect each adapter to the confirmed gateway routes; check the captured page states, loading/error/empty states, desktop/tablet/mobile layouts, navigation paths, and form interaction feedback against the reference set.

## 10. Completion criteria

- All page families and captured states above have a route or an explicit state within a route.
- Repeated snapshots share templates and differ through data or UI state rather than copied page implementations.
- All user-facing controls have a clear UI result, including filters, tabs, booking selections, quantities, forms, and navigation.
- Components consume domain view models through adapters; browser code does not depend on internal service hostnames or guessed endpoints.
- The UI handles loading, empty, error, expired-session, and payment-return states without exposing backend internals.
- Layouts remain usable across desktop, tablet, and mobile widths, with accessible labels, keyboard focus, and image alternatives.
