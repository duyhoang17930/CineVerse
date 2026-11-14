# Galaxy cinema media and descriptions — 14 November 2026

Follows [the directory import](galaxy-cinemas-2026-11-14.md). This import supplies the content that the
public Rạp/Giá vé (`/cinemas/:slug`) and Rạp đặc biệt (`/special-cinemas`, `/special-cinemas/:slug`,
`/amenities/:slug`) pages need to match the Galaxy Cinema layout.

## Source

The data was read from the public Galaxy page payloads (`__NEXT_DATA__`) of
`https://www.galaxycine.vn/rap-gia-ve/{sourceSlug}/` for all 32 venues and
`https://www.galaxycine.vn/rap-gia-ve/premium-hall/`. There was one request per page, one per second.
The reviewed result is in [galaxy-cinema-media-2026-11-14.json](galaxy-cinema-media-2026-11-14.json).
Galaxy's HTML descriptions were converted to the small Markdown subset that the site renders:
paragraphs, `**bold**` and `- ` lists. Links, inline styles and embedded images were removed.

## What changed

| Content | Change |
|---|---|
| `cinema-info-{venue}` (32) | New version with Galaxy's full description. `landscape`, `cover` and ordered `still` gallery source media are attached. |
| `cinema-pricing` entries (32) | Galaxy's price-table images are attached as `still` media on the current version. The text stays the same and is shown as "Điều kiện và lưu ý về giá vé". |
| Special classification | Matches Galaxy's premium-hall list: Aeon Mall Huế, CineX Hanoi Centre, CineX Sala, Parc Mall, Thiso Phan Huy Ích, Gold Coast Nha Trang and Vincom Vinh. AEON Mall Thanh Khê and AEON Mall Hạ Long are now `cinema-profile`. |
| Experiences (11) | New version with Galaxy's description and a group category: `experience-technology`, `experience-style` or `experience-amenity`. `cover` and `still` media are attached. `parc-mall` stays `experience` and is not shown in any group. |

Special venues use the premium-hall gallery as their `still` images. Other venues use the cinema-page
gallery.

## Rights and limits

- Images are referenced by their `cdn.galaxycine.vn` URL with `rights_status = 'reference_only'`. No image
  files were downloaded or copied. Staff can replace or reject them in the admin media manager.
- Price tables are Galaxy's own images. Their numbers were not transcribed into checkout pricing rules.
  Quotes still come from the Cinema pricing rules.
- Descriptions are Galaxy's published marketing text. Each one is attributed with a `Nguồn:` link that the
  pages render as "Nguồn: Galaxy Cinema".
- Before replacing media, the migration removes only source media whose `source_page_url` is on
  galaxycine.vn. It never fills a slot that staff-added media already holds, and it refuses to supersede a
  staff draft.

## Reproducing

`node scripts/generate-galaxy-cinema-media-import.mjs` regenerates
`db/migrations/20261114000004_galaxy_cinema_media.sql` from the manifest, without network or database
access. `node scripts/apply-galaxy-cinema-import.mjs --apply` backs up both databases and applies any
unapplied Galaxy migrations. The standard migration runner registers this file for new environments.
