# Catalog service

Catalog owns movie metadata, localized genres, credits, editorial shelves, articles, policies, FAQs, service copy, and
catalog media rights. It connects only to `CATALOG_DATABASE_URL` and uses the public Supabase URL to form short-lived
signed URLs for approved assets in the private `catalog-private` bucket. It uses only the publishable key; it never
receives a Supabase service-role key.

The service listens on port 3102 when run directly and port 3000 in Compose. Compose does not publish its port. Every
catalog API request requires `X-CineVerse-Service-Token` matching `CATALOG_SERVICE_TOKEN`; the public Gateway proxies
staff routes through explicit admin allow-list entries.

## Read API

OpenAPI contract: [openapi.yaml](openapi.yaml).

- `GET /internal/v1/catalog/movies`: published movie summaries; supports `locale`, `genre`, `ageRating`,
  `releaseStatus`, `limit`, and `cursor`.
- `GET /internal/v1/catalog/search`: published movie search using PostgreSQL full-text search; supports `q`, `locale`,
  `genre`, `ageRating`, `limit`, and `cursor`.
- `GET /internal/v1/catalog/movies/{slug}`: a published movie detail record with credits.
- `GET /internal/v1/catalog/shelves/{slug}`: a published, ordered movie shelf.
- `GET /internal/v1/catalog/content?kind=...`: published article, policy, FAQ, or service-copy summaries.
- `GET /internal/v1/catalog/content/{kind}/{slug}`: published content with Markdown body text.

All lists are bounded to 1–50 records and use slug/position ordering. Cursors include the catalog publication revision;
the service returns `409 CURSOR_STALE` if content changed between pages. Locale lookup falls back to Vietnamese per
record. Unknown or unpublished slugs return a safe 404. Responses use an ETag and a 120-second shared
cache lifetime; the revision changes when catalog data changes.

## Content and rights

The migration creates no movie, article, policy, or FAQ records. Captured UI fixtures are not an authoritative import
source. A record cannot be published without a named source owner and source reference. A score also requires its
source. Artwork stays in the private `catalog-private` bucket. A database-backed Storage policy allows signing only
when the matching rights record is approved and its time window is active. The API returns five-minute signed URLs
only for those records; unreviewed, expired, or rejected assets never appear in responses. The older `catalog-public`
bucket is not used by this service.

The Catalog staff API can create and revise movie and editorial drafts for a verified staff session with
`catalog.content.edit`. Draft writes use column-scoped database grants, optimistic timestamps, idempotency keys, and
transaction-local actor/request metadata. Submit, request-changes, publish, return-to-draft, archive, and create-version
commands validate permission at Identity and again at the database transition trigger. The runtime role cannot directly
update publication status; its only status path is a restricted security-definer command. Review, publish, archive, and
media-rights permissions have no staff role mapping by default. The append-only audit log stores action, actor,
permission, reason code, and request ID without copying content or PII. Owner-controlled seed/import tooling must set
`cineverse.permission` for each workflow transition and may set `cineverse.actor_id` when the action has a human
reviewer. Legal and commercial copy still requires its owner before publication.

## Local startup

Set `CATALOG_DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, and a fresh random `CATALOG_SERVICE_TOKEN` in the root `.env`. Then run
`npm run build:backend` once and `npm run dev:catalog`. Hosted migrations remain pending until the user creates and
links the `cineverse-dev` project.
