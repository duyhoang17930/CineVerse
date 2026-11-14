# Galaxy cinema directory enrichment — 14 November 2026

Imported from the public Galaxy website using the built-in web browsing tool and its indexed official-page results. No automated browser or scripted network crawler was used to collect this import. The Node scripts in this change only prepare and apply local data.

## Imported data

| Data | Before | After |
|---|---:|---:|
| Published cinema location filters | 2 | 14 |
| Published venues | 3 | 32 |
| New cinema profile content entries | 0 | 32 |
| New cinema pricing information entries | 0 | 32 |
| Venues classified as special in profile content | — | 9 |
| Experience pages refreshed/added | — | 11 |
| Active checkout pricing rules | 7 | 7 |

The import includes the full 32-venue directory observed in Galaxy's navigation: 13 venues in its Hồ Chí Minh menu group, 8 in Miền Trung, 4 in Mê Kông, 3 in Hà Nội, 2 in Miền Nam, and one each in Hải Phòng and Quảng Ninh.

Fourteen location filters follow Galaxy's commercial grouping. They are not an authoritative current administrative-province register. Source addresses are retained where these differ: Bến Tre locations have Vĩnh Long addresses, Bà Rịa has a TP.HCM address, and the Thừa Thiên Huế filter contains a TP.Huế address.

## Sources and confidence

- [Galaxy directory and location filters](https://www.galaxycine.vn/lich-chieu/).
- Each venue's individual Galaxy source URL and paraphrased description are recorded in [the import manifest](galaxy-cinemas-2026-11-14.json).
- [Happy Day reference prices and exclusions](https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/) supply 31 venue-specific Tuesday 2D amounts. That source was indexed approximately two months before this collection. These are explicitly labelled reference information and do not change checkout quote calculation.
- [Galaxy ticket-class guidance](https://www.galaxycine.vn/hoi-dap/) explains member prices and in-person age/height verification.
- [IMAX with Laser](https://www.galaxycine.vn/rap-gia-ve/premium-hall/imax-with-laser/), [Onyx x Dolby Atmos](https://www.galaxycine.vn/rap-gia-ve/premium-hall/onyx-x-dolby-atmos/), and the other experience URLs appear in the manifest.
- Galaxy verifies the Đan Phượng venue name and its opening promotion, but the browsing tool could not read its venue detail. Its address was additionally checked against [Local Vietnam](https://localvietnam.net/vi/c/cinemas-theaters/hanoi) and [Xem Ở Đâu](https://xemodau.com/phim-chieu-rap). This exception is disclosed in the profile body and manifest; it must not be represented as an address read directly from Galaxy.

Many Galaxy slug-page opens returned redirect loops. Indexed official results supplied the readable details. Regular ticket tables were exposed as images without reliable image/table contents, so no normal-price matrix was invented. The captured Happy Day source does not list the new Hạ Long venue; its pricing entry contains guidance and source links without an inferred amount.

## Storage and application behavior

- Venue and city records are in the Cinema database, with source links and normal draft → in-review → published transitions for new rows.
- Existing venue IDs, source ownership, and staff-managed fields are preserved. Missing phone/website fields receive published source contact information. All imported venues use Galaxy's published `19002224` hotline.
- Existing published facility/contact relations are immutable. The import respects that rule: it attaches relations before publishing new venues and records the full descriptive facility list in each editable catalog profile, including the three pre-existing venues.
- Profiles are Catalog service content with slugs `cinema-info-{venueSlug}`. Categories are `cinema-profile` or `cinema-special`; the latter determines which venues appear on the special-cinema page.
- Pricing information uses `cinema-prices-{venueSlug}` in category `cinema-pricing`. These are admin-managed content entries, separate from operational Cinema pricing rules.
- Experience pages use category `experience`. Existing published versions are superseded through a new version, preserving previous source media/artwork references and audit history.
- Cinema detail pages render descriptions, price conditions, and source links from Catalog APIs. The special-cinema page filters its venue list from the database classification instead of showing every venue.
- No venue, province, price amount, or experience description was embedded in frontend code.
- No seat maps, live showtimes, auditorium IDs, images, or media licenses were invented. No image files were downloaded or uploaded by this import.

## Reproducing the import

Review the manifest first. `node scripts/generate-galaxy-cinema-import.mjs` generates the two SQL migrations without database or network access. `node scripts/apply-galaxy-cinema-import.mjs --apply` backs up Cinema and Catalog databases, applies only these migrations, and records them in `public.cineverse_migrations`. Applied migrations are skipped on subsequent runs. The standard database migration runner also registers both files for new environments.

Migrations:

- `20261114000002_galaxy_cinema_directory.sql`
- `20261114000003_galaxy_cinema_content.sql`

Backups for the successful application are stored locally under `artifacts/galaxy-cinema-import-1794629939579/`. Do not restore a backup over later user changes without reviewing them.

## Validation

- Frontend TypeScript check and production build passed (`npm run build`).
- Live public APIs returned 14 cities and 32 venues with no pagination cursor remaining.
- All 32 venue names and city relations were compared to the manifest.
- Catalog pagination was followed across all three pages; all 32 profiles and 32 pricing entries had nonempty bodies, all 11 experience slugs were available, and exactly 9 cinema profiles were classified special.
- Hanoi Centre API returned its 11 imported facility relations.
- Nguyễn Du reference pricing returned the expected 55,000 VND amount; Hạ Long returned guidance without an invented numeric price.
- Unicode replacement characters were absent from the imported profile/price bodies.
- `/cinemas`, a newly imported cinema route, `/special-cinemas`, and the new IMAX amenity route returned HTTP 200 from the running frontend. This is route/API/build validation, not a claim that a fresh visual browser pass was performed.
- Checkout pricing-rule count remained 7. Existing published movies were not altered.

Machine-readable local validation results: `artifacts/galaxy-cinema-import-validation.json`.
