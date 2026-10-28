# Final cinema UI evidence

The saved HTML is a design reference only. All production pages are authored React with explicit fixtures; no source HTML or generated document tree is loaded at runtime. The source route/file mapping remains in `tests/fixtures/reference-routes.json`.

## How to inspect

`npm run test:ui` includes the targeted behavior tests, all 55 route checks, and the screenshot matrix. `tests/ui/fidelity.spec.ts` records app/source top, middle and bottom at 1440 and 1280 pixels, plus app screenshots and overflow assertions at 768/390/360 pixels. Files are under `artifacts/ui/p15/` (ignored by git). For row N, compare `source-N-1440-top.png` with `app-N-1440-top.png`; use `middle`, `bottom`, and `1280` for the other desktop views. App clocks are fixed; carousels advance only by user input. Source files are opened locally with network requests blocked. Earlier phase screenshots include expanded FAQ, gallery, tabs, cart and payment dialog states.

Screenshots are review evidence, not automatically approved pixel baselines. Targeted tests assert content, quantities and transitions independently of screenshot appearance.

## All 55 source rows

Every row has the shared screenshot and responsive evidence above, plus the following content/interaction checks. Component paths are relative to `src/features/` unless otherwise stated.

| ID  | Route / owner                                                          | Specific evidence                                                                      |
| --- | ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| 0   | `/reviews`, `catalog-pages`                                            | 15 review rows, excerpt/views, filters, unavailable pagination                         |
| 1   | `/legal/privacy`, `policies/PrivacyContent`                            | Ten privacy sections, source view count, sidebar                                       |
| 2   | `/payment/momo`, `booking/PaymentPage`                                 | 140,000 VND, fixed expiry, cancel/return; non-payable demo panel                       |
| 3   | `/people/actors`, `catalog-pages`                                      | 15 actor rows, country/sort, actor introduction                                        |
| 4   | `/people/directors`, `catalog-pages`                                   | 15 director rows, country/sort, director introduction                                  |
| 5   | `/movies/library`, `catalog-pages`                                     | 15 library rows, five filters, source introduction                                     |
| 6   | `/`, `home-page`                                                       | 16 banners, eight initial posters, quick booking, editorial tabs, nine offers          |
| 7   | `/search?q=Án%20Mạng%20Karaoke&scenario=empty`, `support-pages`        | Exact Vietnamese Karaoke query and zero results; ordinary search returns matching film |
| 8   | `/movies/imax`, `movie-listing`                                        | Five films and complete IMAX introduction                                              |
| 9   | `/ticket-prices/u22`, `venue-pages`                                    | Region guide, dependent city/cinema, price/combo images, nine conditions               |
| 10  | `/feedback`, `support-pages`                                           | Source field arrangement, native validation, pending state, explicitly unsent demo     |
| 11  | `/membership/rules`, `membership/MemberPolicyContent`                  | Membership sidebar, rules/tier graphics, all notes, notice tab                         |
| 12  | `/membership/benefits`, `membership/MemberPolicyContent`               | Benefits graphic, six notes, policy tabs                                               |
| 13  | `/membership/guide`, `membership/MemberPolicyContent`                  | Four instructional graphics and complete point redemption steps                        |
| 14  | `/cinetag/movie-verse`, `shop-page`                                    | Eleven products, prices, detail, quantity/cart persistence                             |
| 15  | `/cinetag/fan-wibu`, `shop-page`                                       | Six products with correct category/prices                                              |
| 16  | `/cinetag/inner-child`, `shop-page`                                    | Two products with correct category/prices                                              |
| 17  | `/cinetag/yolo`, `shop-page`                                           | One product with correct category/price                                                |
| 18  | `/cinetag/he-da-sac`, `shop-page`                                      | Four products with correct category/prices                                             |
| 19  | `/services`, `promotion-pages`                                         | Five portrait service cards, hover/focus captions and feedback links                   |
| 20  | `/support`, `faq-content`                                              | Ten complete answers, controlled accordion, expanded content                           |
| 21  | `/people/directors/james-wan`, `people-page`                           | Five credits in two columns, four gallery thumbnails, facts and authored biography     |
| 22  | `/promotions`, `promotion-pages`                                       | Nine portrait offers, source order and detail links                                    |
| 23  | `/cinemas/nguyen-du`, `movie-pages`                                    | Four scheduled films, gallery, paired price/information columns and map preview        |
| 24  | `/cinemas/cinex-thiso-mall-sala`, `movie-pages`                        | Five scheduled films, five gallery images, paired price/information and map preview    |
| 25  | `/cinemas/aeon-mall-thanh-khe`, `movie-pages`                          | Four scheduled films, gallery, paired price/information and map preview                |
| 26  | `/promotions/mua-1-tang-1-bap-nuoc`, `promotion-pages`                 | Source promotion image, five conditions and four related cards                         |
| 27  | `/special-cinemas`, `venue-pages`                                      | Seven venues, technology/style/amenity groups, linked detail previews                  |
| 28  | `/amenities/parc-mall`, `venue-pages`                                  | Fifteen original gallery positions, separate selected facility preview                 |
| 29  | `/amenities/boulevard-lounge`, `venue-pages`                           | Twelve gallery images, two participating venues, three benefits                        |
| 30  | `/amenities/cine-de-play`, `venue-pages`                               | Fifteen gallery images, six participating venues, three benefits                       |
| 31  | `/amenities/cinemunch-eatery`, `venue-pages`                           | Eight gallery images, six participating venues, three benefits                         |
| 32  | `/amenities/didim-playground`, `venue-pages`                           | Seven gallery images, two participating venues, three benefits                         |
| 33  | `/movies/monthly`, `catalog-pages`                                     | Fifteen monthly rows, source excerpts, introduction                                    |
| 34  | `/movies/monthly/phim-hay-thang-10`, `articles/OctoberFeatureContent`  | Full authored feature, five figures and related links                                  |
| 35  | `/movies/coming-soon`, `movie-listing`                                 | Twenty-eight posters and full upcoming introduction                                    |
| 36  | `/legal/operation`, `policies/OperationContent`                        | Nine operating-policy sections and source view count                                   |
| 37  | `/legal/operation`, same owner                                         | Second capture maps to the same policy; top/middle/bottom recorded independently       |
| 38  | `/blog/shang-chi-chau-a`, `articles/ShangChiContent`                   | Full authored article, three figures, emphasis and related links                       |
| 39  | `/legal/terms`, `policies/TermsContent`                                | Nine source terms sections and source view count                                       |
| 40  | `/blog`, `catalog-pages`                                               | Fifteen blog rows, source excerpts and introduction                                    |
| 41  | `/people/actors/tran-thanh`, `people-page`                             | Sixteen credits in two columns, source facts and updating biography                    |
| 42  | `/careers`, `careers-page`                                             | Isolated Studio masthead, original interior banner, six jobs, filters and pagination   |
| 43  | `/about`, `policies/AboutContent`                                      | Four source paragraphs, source views and booking link                                  |
| 44  | `/movies/now-showing`, `movie-listing`                                 | Sixteen posters and full now-showing introduction                                      |
| 45  | `/reviews/an-mang-karaoke-review`, `articles/KaraokeReviewContent`     | Full authored review, three figures and source related order                           |
| 46  | `/booking?stage=empty`, `booking/Selection`                            | Empty city/movie selection, disabled continuation, zero total                          |
| 47  | `/booking?stage=location&city=…`, `booking/Selection`                  | Da Nang city selected, correct venue options                                           |
| 48  | `/movies/cua-lai-vo-bau`, `movie-details`                              | Archive facts, cast, still gallery, updating sections, four illustrated related links  |
| 49  | `/movies/an-mang-karaoke`, `movie-details`                             | Active film facts, poster/hero, source synopsis, 31 venue schedule list                |
| 50  | `/booking?stage=session&…`, `booking/Selection`                        | Karaoke/Coop Da Nang/22:30 context, dependent resets and refresh                       |
| 51  | `/booking?step=seats`, `booking/SeatPicker`                            | 141 positions, 26 sold, H7, eight-seat limit, group semantics, expiry/reset            |
| 52  | `/booking?step=concessions`, `booking/Concessions`                     | Seven source combos, exact prices, quantity persistence, 140,000 checkpoint            |
| 53  | `/booking?step=payment`, `booking/PaymentOptions`                      | Five provider logos/labels, promo and Stars panels, ticket consent prerequisite        |
| 54  | `/booking?step=payment&confirm=1`, `booking/BookingConfirmationTicket` | Narrow perforated ticket, iCombo alias, source seeded consent, 140,000 total           |

## Deliberate differences and source limits

- Captured personal account names, payment identifiers and live QR payloads are not copied into runtime. The normal header is logged out; a local account demo can show an anonymous member. MoMo retains the captured panel structure with a visibly non-payable demo square and a demo notice. Real authentication, reservations, discounts, loyalty balances, payment, feedback delivery and job applications need service contracts.
- The saved files supply desktop views. Mobile/tablet layouts are authored adaptations, verified for overflow and control access, rather than claims of unsupplied mobile pixel matches.
- Assets available only as embedded CSS images or canvas pixels were recovered as image files. Cinema map previews are static raster captures of the supplied embedded maps, with attribution preserved and links to Maps; they do not pretend to provide live map controls. Source lazy-loading blanks are replaced with the verified image when available. The Quy Tu credit has no reliable matching image, so it shows an unavailable image state. Video trailers are unavailable.
- Only captured sessions and prices are selectable. Missing venue dates, U22 prices, article/person/movie details, directory pages and promotion conditions use explicit unavailable states. Parc facility tabs show a separate facility preview while preserving all original gallery positions. Source captures do not define the selected-tab gallery transition.
- Historical source dates, offers and policy copy are reproduced as supplied. They are fixture content, not live inventory or current legal approval.
- Fine spacing and text wrapping can differ from the captured browser, including cinema information block widths and the demo provider decoration. The evidence is a structural/asset comparison, not a claim of exact pixel equality.
- Social counters are fixed source values and Likes are local state. Share copies the local URL. External social/store links are normal user-initiated links; no external submission runs in the app.

## Architecture and test environment

Legacy fuzzy lookup, duplicate data/adapter types, generated reference documents and generic editorial renderer were removed. Asset extraction tooling and its manifest live in `scripts/`; they supply image files only. Domain fixtures and named prose components are reviewed source code. The public gateway client is retained for future adapters; setting the API URL does not activate a backend.

The initial final-suite attempt hit Windows IPv4 port exhaustion: a system service held 15,002 IPv4 listening ports. IPv6 initially passed the twelve affected route cases, but longer runs also hit transient socket failures. Tests now serve the actual production-build files through Playwright request fulfillment, retaining the same origin, browser isolation and SPA navigation without opening an OS socket per asset. This changes test transport only, not production code or OS settings. Source HTML is still opened locally, never used as app output. Final results are recorded in the phase checklist after the complete run.

## Corrections found by visual review

The final comparison caught and corrected differences beyond the earlier phase test assertions: compact directory filter widths and column ratio; 600px centered editorial figures and paragraph rhythm; service portrait grid and promotion crop; membership panel geometry; short empty-search layout with query/clear controls; two-column profile credits and thumbnail gallery; two-row/four-visible-column booking movie picker; original gallery starting positions (Cine De Play 2, Cinemunch 3, Didim 4) and overlaid dots; cinema card typography and the Sala-specific 7.1 Coi Nguyen score, plus price/information columns with map previews (including recapturing Sala after its embedded map rendered); all 16 homepage banners; exact G-Star join artwork; footer branding; and MoMo panel/card proportions. No pixel baseline was regenerated to conceal a mismatch.

The added checkout edge-case test exposed keyboard focus leaving the native dialog at the end of its tab sequence. The shared dialog now explicitly wraps Tab/Shift+Tab among visible enabled controls and still restores focus on Escape. The repaired test also checks voucher removal, zero Stars, provider failure/retry and rejection of a tampered stored provider.

## Final executed validation

- `npm run build`: TypeScript and Vite pass on the final output.
- `npm run format:check`: all source and test files pass.
- `npm run test:ui`: **178 passed (8.3m)**.
- After the final G-Star artwork update, `npm run test:ui -- tests/ui/fidelity.spec.ts tests/ui/shell.spec.ts`: **58 passed (5.1m)**, refreshing the full 825-image matrix.
- After recapturing the previously blank Sala map image, rebuilt and reran `npm run test:ui -- tests/ui/fidelity.spec.ts -g "visual evidence 24$"`: **1 passed (8.5s)**, refreshing that source/app row at all five widths. The image-only change does not alter behavior.
- `git diff --cached --check`: clean; phase commit ledger is in the checklist. Screenshot artifacts are local review output and can be regenerated with the above suite.

Final cinema-card typography and capture-specific rating corrections were verified with `npm run test:ui -- tests/ui/cinemas.spec.ts tests/ui/fidelity.spec.ts -g "cinema|visual evidence 2[345]$"`: **7 passed (48.9s)**. All three cinema matrix rows were refreshed after the final build; formatting was rechecked successfully.
