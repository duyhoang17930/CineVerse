# Catalog service

Catalog owns movie metadata, localized genres, credits, editorial shelves, articles, policies, FAQs, service copy, and
catalog media rights. It connects only to `CATALOG_DATABASE_URL`. `CATALOG_MEDIA_PROVIDER=local` stores approved media in
the private `catalog-private` volume and serves short-lived signed Gateway URLs. Set it to `cloudinary` to store private,
authenticated images and videos in Cloudinary and deliver signed URLs through its CDN. Cloudinary delivery signatures
are bearer links and do not expire unless token-based access is enabled for the Cloudinary account.

The service listens on port 3102 when run directly and port 3000 in Compose. Compose does not publish its port. Every
catalog API request requires `X-CineVerse-Service-Token` matching `CATALOG_SERVICE_TOKEN`; the public Gateway proxies
staff routes through explicit admin allow-list entries.

## Read API

OpenAPI contract: [openapi.yaml](openapi.yaml).

- `GET /internal/v1/catalog/movies`: published movie summaries; supports `locale`, `genre`, `ageRating`,
  `releaseStatus`, `limit`, and `cursor`. Set `includeCredits=true` when a screen needs cast and director records in the
  same paginated response.
- `GET /internal/v1/catalog/search`: published movie search using PostgreSQL full-text search; supports `q`, `locale`,
  `genre`, `ageRating`, `limit`, and `cursor`.
- `GET /internal/v1/catalog/movies/{slug}`: a published movie detail record with credits.
- `GET /internal/v1/catalog/shelves/{slug}`: a published, ordered movie shelf.
- `GET /internal/v1/catalog/content?kind=...`: published article, policy, FAQ, or service-copy summaries. Set
  `includeBody=true` when a screen needs the Markdown bodies in the same paginated response.
- `GET /internal/v1/catalog/content/{kind}/{slug}`: published content with Markdown body text.

All lists are bounded to 1–50 records and use slug/position ordering. Cursors include the catalog publication revision;
the service returns `409 CURSOR_STALE` if content changed between pages. Locale lookup falls back to Vietnamese per
record. Unknown or unpublished slugs return a safe 404. Responses use an ETag and a 120-second shared
cache lifetime; the revision changes when catalog data changes.

## Content and rights

The migration creates no movie, article, policy, or FAQ records. Captured UI fixtures are not an authoritative import
source. A record cannot be published without a named source owner and source reference. A score also requires its
source. Catalog signs five-minute URLs only for approved rights records in their active time window; unreviewed, expired,
or rejected assets never appear in public responses. Cloudinary's authenticated signed URLs are long-lived bearer links,
so unlinking an asset does not revoke a link that was already issued.

The Catalog staff API can create and revise movie and editorial drafts for a verified staff session with
`catalog.content.edit`. Draft writes use column-scoped database grants, optimistic timestamps, idempotency keys, and
transaction-local actor/request metadata. Submit, request-changes, publish, return-to-draft, archive, and create-version
commands validate permission at Identity and again at the database transition trigger. The runtime role cannot directly
update publication status; its only status path is a restricted security-definer command. The explicit `platform_admin`
allow-list grants the complete movie/editorial lifecycle and catalog media upload/rights review; other roles retain only
their mapped permissions. The append-only audit log stores action, actor, permission, reason code, and request ID without
copying content or PII. Owner-controlled seed/import tooling must set `cineverse.permission` for each workflow transition
and may set `cineverse.actor_id` when the action has a human reviewer. Legal and commercial copy still requires its owner
before publication.

## Local startup

Set `CATALOG_DATABASE_URL`, `MEDIA_ROOT`, `MEDIA_PUBLIC_BASE_URL`, `MEDIA_SIGNING_KEY`, and a fresh random
`CATALOG_SERVICE_TOKEN` in the root `.env`. To enable Cloudinary, also set `CATALOG_MEDIA_PROVIDER=cloudinary` and put the
Cloudinary API URL from its Console in `CLOUDINARY_URL`. Keep this URL in the ignored local `.env`; never put it in
frontend variables. Run `npm run build:backend` once and `npm run dev:catalog`. The current staff upload endpoints accept
artwork images; the storage adapter also supports video files for future catalog video uploads. Existing Galaxy Cinema
trailers remain YouTube links and are not copied to Cloudinary. To copy direct Galaxy image references, run
`node scripts/migrate-catalog-source-media-to-cloudinary.mjs`; it fills `source_media_references.cloudinary_url` and
preserves each original `source_url` and source page. Cloudinary delivery URLs are authenticated signed links and remain
valid unless token-based access is enabled for the account.
