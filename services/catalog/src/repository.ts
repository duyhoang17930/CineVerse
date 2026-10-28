import type { Pool } from '@cineverse/database'
import type {
  AdminCatalogContentKind,
  AdminCatalogContentQuery,
  AdminCatalogMovieStatus,
  AdminCatalogMoviesQuery,
} from '@cineverse/contracts'

export type CatalogContentKind = 'article' | 'policy' | 'faq' | 'service'
export type CatalogReleaseStatus = 'now_showing' | 'coming_soon' | 'ended'
export type CatalogAgeRating = 'P' | 'K' | 'T13' | 'T16' | 'T18'

export interface MovieFilters {
  locale: string
  genre?: string
  ageRating?: CatalogAgeRating
  releaseStatus?: CatalogReleaseStatus
  query?: string
  after?: string
  limit: number
}

interface MovieRow {
  id: string
  slug: string
  locale: string
  title: string
  synopsis: string | null
  release_date: string | null
  duration_minutes: number | null
  age_rating: CatalogAgeRating | null
  score: number | null
  release_status: CatalogReleaseStatus
  genres: Array<{ slug: string; name: string }>
  artworks: Array<{ variant: string; bucket_id: string; object_path: string; alt_text: string }>
}

interface ContentRow {
  id: string
  kind: CatalogContentKind
  slug: string
  locale: string
  version: number
  title: string
  summary: string | null
  body_markdown: string
  category: string | null
  effective_at: string | null
  published_at: string
}

const movieFields = `
  m.id, m.slug, m.locale, m.title, m.synopsis,
  m.release_date::text as release_date, m.duration_minutes, m.age_rating,
  m.score::float8 as score, m.release_status,
  (
    select coalesce(
      jsonb_agg(jsonb_build_object('slug', g.slug, 'name', g.name) order by g.name),
      '[]'::jsonb
    )
    from catalog.movie_genres mg
    join catalog.genres g on g.slug = mg.genre_slug and g.locale = mg.locale
    where mg.movie_id = m.id and g.status = 'published'
  ) as genres,
  (
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'variant', artwork.variant,
          'bucket_id', asset.bucket_id,
          'object_path', asset.object_path,
          'alt_text', asset.alt_text
        ) order by artwork.variant, artwork.position
      ),
      '[]'::jsonb
    )
    from catalog.movie_artworks artwork
    join catalog.media_assets asset on asset.id = artwork.asset_id
    where artwork.movie_id = m.id
      and asset.bucket_id = 'catalog-private'
      and asset.rights_status = 'approved'
      and (asset.rights_start is null or asset.rights_start <= now())
      and (asset.rights_end is null or asset.rights_end > now())
  ) as artworks`

export async function readCatalogRevision(pool: Pool): Promise<number> {
  const result = await pool.query<{ revision: string }>(
    'select revision::text as revision from catalog.publication_revision where singleton',
  )
  const revision = Number(result.rows[0]?.revision)
  if (!Number.isSafeInteger(revision) || revision < 1) {
    throw new Error('Catalog publication revision is unavailable')
  }
  return revision
}

interface StaffMovieSummary {
  id: string
  slug: string
  locale: string
  version: number
  title: string
  releaseDate: string | null
  releaseStatus: CatalogReleaseStatus
  status: AdminCatalogMovieStatus
  updatedAt: string
}

export async function listStaffMovies(
  pool: Pool,
  filters: AdminCatalogMoviesQuery,
): Promise<StaffMovieSummary[]> {
  const result = await pool.query<StaffMovieSummary>(
    `select id, slug, locale, version, title, release_date::text as "releaseDate",
      release_status as "releaseStatus", status, updated_at::text as "updatedAt"
     from catalog.movies
     where locale = $1
       and ($2::text is null or status = $2)
       and ($3::text is null or strpos(lower(title), lower($3)) > 0 or strpos(lower(slug), lower($3)) > 0)
       and ($4::uuid is null or id < $4)
     order by id desc
     limit $5`,
    [filters.locale, filters.status ?? null, filters.q ?? null, filters.cursor ?? null, filters.limit + 1],
  )
  return result.rows
}

export async function getStaffMovieById(
  pool: Pool,
  movieId: string,
): Promise<{
  id: string
  slug: string
  locale: string
  version: number
  title: string
  releaseDate: string | null
  releaseStatus: CatalogReleaseStatus
  status: AdminCatalogMovieStatus
  updatedAt: string
  synopsis: string | null
  durationMinutes: number | null
  ageRating: CatalogAgeRating | null
  score: number | null
  scoreSource: string | null
  sourceOwner: string | null
  sourceReference: string | null
  publishedAt: string | null
  createdAt: string
  genres: Array<{ slug: string; name: string; status: 'draft' | 'published' | 'archived' }>
  credits: Array<{ displayName: string; role: 'cast' | 'director' | 'writer' | 'producer' | 'composer'; characterName: string | null }>
  artworks: Array<{
    variant: 'poster' | 'landscape' | 'hero'
    altText: string
    rightsStatus: 'unverified' | 'approved' | 'rejected' | 'expired'
    rightsOwner: string | null
    licenseReference: string | null
    rightsStart: string | null
    rightsEnd: string | null
  }>
} | null> {
  const selected = await pool.query<{
    id: string
    slug: string
    locale: string
    version: number
    title: string
    releaseDate: string | null
    releaseStatus: CatalogReleaseStatus
    status: AdminCatalogMovieStatus
    updatedAt: string
    synopsis: string | null
    durationMinutes: number | null
    ageRating: CatalogAgeRating | null
    score: number | null
    scoreSource: string | null
    sourceOwner: string | null
    sourceReference: string | null
    publishedAt: string | null
    createdAt: string
  }>(
    `select id, slug, locale, version, title, release_date::text as "releaseDate",
      release_status as "releaseStatus", status, updated_at::text as "updatedAt", synopsis,
      duration_minutes as "durationMinutes", age_rating as "ageRating", score::float8 as score,
      score_source as "scoreSource", source_owner as "sourceOwner", source_reference as "sourceReference",
      published_at::text as "publishedAt", created_at::text as "createdAt"
     from catalog.movies where id = $1`,
    [movieId],
  )
  const movie = selected.rows[0]
  if (!movie) return null

  const [genres, credits, artworks] = await Promise.all([
    pool.query<{ slug: string; name: string; status: 'draft' | 'published' | 'archived' }>(
      `select genre.slug, genre.name, genre.status
       from catalog.movie_genres relation
       join catalog.genres genre on genre.slug = relation.genre_slug and genre.locale = relation.locale
       where relation.movie_id = $1 order by genre.name`,
      [movieId],
    ),
    pool.query<{
      displayName: string
      role: 'cast' | 'director' | 'writer' | 'producer' | 'composer'
      characterName: string | null
    }>(
      `select display_name as "displayName", role, character_name as "characterName"
       from catalog.movie_credits where movie_id = $1 order by role, position, id`,
      [movieId],
    ),
    pool.query<{
      variant: 'poster' | 'landscape' | 'hero'
      altText: string
      rightsStatus: 'unverified' | 'approved' | 'rejected' | 'expired'
      rightsOwner: string | null
      licenseReference: string | null
      rightsStart: string | null
      rightsEnd: string | null
    }>(
      `select artwork.variant, asset.alt_text as "altText", asset.rights_status as "rightsStatus",
        asset.rights_owner as "rightsOwner", asset.license_reference as "licenseReference",
        asset.rights_start::text as "rightsStart", asset.rights_end::text as "rightsEnd"
       from catalog.movie_artworks artwork
       join catalog.media_assets asset on asset.id = artwork.asset_id
       where artwork.movie_id = $1 order by artwork.variant, artwork.position`,
      [movieId],
    ),
  ])
  return {
    ...movie,
    genres: genres.rows,
    credits: credits.rows,
    artworks: artworks.rows,
  }
}

interface StaffContentSummary {
  id: string
  kind: AdminCatalogContentKind
  slug: string
  locale: string
  version: number
  title: string
  summary: string | null
  category: string | null
  status: AdminCatalogMovieStatus
  effectiveAt: string | null
  publishedAt: string | null
  updatedAt: string
}

export async function listStaffContent(
  pool: Pool,
  filters: AdminCatalogContentQuery,
): Promise<StaffContentSummary[]> {
  const result = await pool.query<StaffContentSummary>(
    `select id, kind, slug, locale, version, title, summary, category, status,
      effective_at::text as "effectiveAt", published_at::text as "publishedAt",
      updated_at::text as "updatedAt"
     from catalog.content_entries
     where kind = $1 and locale = $2
       and ($3::text is null or status = $3)
       and ($4::text is null or strpos(lower(title), lower($4)) > 0 or strpos(lower(slug), lower($4)) > 0)
       and ($5::uuid is null or id < $5)
     order by id desc limit $6`,
    [filters.kind, filters.locale, filters.status ?? null, filters.q ?? null, filters.cursor ?? null, filters.limit + 1],
  )
  return result.rows
}

export async function getStaffContentById(
  pool: Pool,
  contentId: string,
): Promise<StaffContentSummary & {
  bodyMarkdown: string
  sourceOwner: string | null
  sourceReference: string | null
  validUntil: string | null
  createdAt: string
} | null> {
  const result = await pool.query<StaffContentSummary & {
    bodyMarkdown: string
    sourceOwner: string | null
    sourceReference: string | null
    validUntil: string | null
    createdAt: string
  }>(
    `select id, kind, slug, locale, version, title, summary, category, status,
      body_markdown as "bodyMarkdown", source_owner as "sourceOwner",
      source_reference as "sourceReference", effective_at::text as "effectiveAt",
      published_at::text as "publishedAt", valid_until::text as "validUntil",
      created_at::text as "createdAt", updated_at::text as "updatedAt"
     from catalog.content_entries where id = $1`,
    [contentId],
  )
  return result.rows[0] ?? null
}

export async function listMovies(pool: Pool, filters: MovieFilters): Promise<MovieRow[]> {
  const result = await pool.query<MovieRow>(
    `
      with selected as (
        select distinct on (m.slug) m.*
        from catalog.movies m
        where m.status = 'published'
          and m.locale = any($1::text[])
          and ($3::text is null or m.age_rating = $3)
          and ($4::text is null or m.release_status = $4)
          and ($5::text is null or exists (
            select 1
            from catalog.movie_genres mg
            join catalog.genres g on g.slug = mg.genre_slug and g.locale = mg.locale
            where mg.movie_id = m.id and mg.genre_slug = $5 and g.status = 'published'
          ))
          and ($6::text is null or m.search_document @@ websearch_to_tsquery('simple', $6))
          and ($7::text is null or m.slug > $7)
        order by m.slug, (m.locale = $2) desc, m.published_at desc, m.version desc
      )
      select ${movieFields}
      from selected m
      order by m.slug
      limit $8
    `,
    [
      [...new Set([filters.locale, 'vi'])],
      filters.locale,
      filters.ageRating ?? null,
      filters.releaseStatus ?? null,
      filters.genre ?? null,
      filters.query ?? null,
      filters.after ?? null,
      filters.limit,
    ],
  )
  return result.rows
}

export async function getMovieBySlug(
  pool: Pool,
  slug: string,
  locale: string,
): Promise<
  | (MovieRow & {
      credits: Array<{ displayName: string; role: string; characterName: string | null }>
    })
  | null
> {
  const result = await pool.query<MovieRow>(
    `
      select ${movieFields}
      from catalog.movies m
      where m.slug = $1
        and m.locale = any($2::text[])
        and m.status = 'published'
      order by (m.locale = $3) desc, m.published_at desc, m.version desc
      limit 1
    `,
    [slug, [...new Set([locale, 'vi'])], locale],
  )
  const movie = result.rows[0]
  if (!movie) return null

  const credits = await pool.query<{
    display_name: string
    role: string
    character_name: string | null
  }>(
    `select display_name, role, character_name
     from catalog.movie_credits
     where movie_id = $1
     order by role, position, id`,
    [movie.id],
  )

  return {
    ...movie,
    credits: credits.rows.map((credit) => ({
      displayName: credit.display_name,
      role: credit.role,
      characterName: credit.character_name,
    })),
  }
}

export async function listShelfMovies(
  pool: Pool,
  slug: string,
  locale: string,
  afterPosition: number | undefined,
  limit: number,
): Promise<{ title: string; position: number; movie: MovieRow }[]> {
  const result = await pool.query<{ shelf_title: string; position: number } & MovieRow>(
    `
      with shelf as (
        select s.id, s.slug, s.locale, s.title
        from catalog.editorial_shelves s
        where s.slug = $1 and s.locale = any($2::text[]) and s.status = 'published'
        order by (s.locale = $3) desc, s.published_at desc, s.version desc
        limit 1
      ), movies as (
        select distinct on (m.slug) m.*, shelf.title as shelf_title, entry.position
        from shelf
        join catalog.editorial_shelf_movies entry
          on entry.shelf_id = shelf.id
        join catalog.movies m
          on m.id = entry.movie_id and m.locale = shelf.locale
        where m.status = 'published'
          and ($4::integer is null or entry.position > $4)
        order by m.slug, entry.position
      )
      select ${movieFields}, m.shelf_title, m.position
      from movies m
      order by m.position
      limit $5
    `,
    [slug, [...new Set([locale, 'vi'])], locale, afterPosition ?? null, limit],
  )
  return result.rows.map(({ shelf_title, position, ...movie }) => ({
    title: shelf_title,
    position,
    movie,
  }))
}

export async function getShelfTitle(
  pool: Pool,
  slug: string,
  locale: string,
): Promise<string | null> {
  const result = await pool.query<{ title: string }>(
    `select title
     from catalog.editorial_shelves
     where slug = $1 and locale = any($2::text[]) and status = 'published'
     order by (locale = $3) desc, published_at desc, version desc
     limit 1`,
    [slug, [...new Set([locale, 'vi'])], locale],
  )
  return result.rows[0]?.title ?? null
}

export async function listContent(
  pool: Pool,
  kind: CatalogContentKind,
  locale: string,
  afterSlug: string | undefined,
  limit: number,
): Promise<ContentRow[]> {
  const result = await pool.query<ContentRow>(
    `
      with selected as (
        select distinct on (entry.slug) entry.*
        from catalog.content_entries entry
        where entry.kind = $1
          and entry.locale = any($2::text[])
          and entry.status = 'published'
          and (entry.valid_until is null or entry.valid_until > now())
          and (entry.kind <> 'policy' or entry.effective_at <= now())
          and ($4::text is null or entry.slug > $4)
        order by entry.slug, (entry.locale = $3) desc,
          entry.effective_at desc nulls last, entry.version desc
      )
      select id, kind, slug, locale, version, title, summary, body_markdown,
        category, effective_at::text as effective_at, published_at::text as published_at
      from selected
      order by slug
      limit $5
    `,
    [kind, [...new Set([locale, 'vi'])], locale, afterSlug ?? null, limit],
  )
  return result.rows
}

export async function getContentBySlug(
  pool: Pool,
  kind: CatalogContentKind,
  slug: string,
  locale: string,
): Promise<ContentRow | null> {
  const result = await pool.query<ContentRow>(
    `
      select id, kind, slug, locale, version, title, summary, body_markdown,
        category, effective_at::text as effective_at, published_at::text as published_at
      from catalog.content_entries entry
      where entry.kind = $1
        and entry.slug = $2
        and entry.locale = any($3::text[])
        and entry.status = 'published'
        and (entry.valid_until is null or entry.valid_until > now())
        and (entry.kind <> 'policy' or entry.effective_at <= now())
      order by (entry.locale = $4) desc,
        entry.effective_at desc nulls last, entry.version desc
      limit 1
    `,
    [kind, slug, [...new Set([locale, 'vi'])], locale],
  )
  return result.rows[0] ?? null
}

export function toMovieSummary(
  movie: MovieRow,
  signedUrls: Map<string, string>,
): Record<string, unknown> {
  const artwork: Record<string, string | null> = { poster: null, landscape: null, hero: null }
  for (const asset of movie.artworks) {
    if (asset.variant in artwork && artwork[asset.variant] === null) {
      artwork[asset.variant] = signedUrls.get(asset.object_path) ?? null
    }
  }

  return {
    slug: movie.slug,
    locale: movie.locale,
    title: movie.title,
    artwork,
    genres: movie.genres,
    ...(movie.score === null ? {} : { score: movie.score }),
    ...(movie.age_rating === null ? {} : { age: movie.age_rating }),
  }
}

export function toMovieDetail(
  movie: NonNullable<Awaited<ReturnType<typeof getMovieBySlug>>>,
  signedUrls: Map<string, string>,
): Record<string, unknown> {
  return {
    ...toMovieSummary(movie, signedUrls),
    synopsis: movie.synopsis,
    releaseDate: movie.release_date,
    durationMinutes: movie.duration_minutes,
    releaseStatus: movie.release_status,
    credits: movie.credits,
  }
}

export function toContent(content: ContentRow, includeBody = false): Record<string, unknown> {
  return {
    kind: content.kind,
    slug: content.slug,
    locale: content.locale,
    version: content.version,
    title: content.title,
    summary: content.summary,
    ...(includeBody ? { bodyMarkdown: content.body_markdown } : {}),
    category: content.category,
    ...(content.effective_at ? { effectiveAt: content.effective_at } : {}),
    publishedAt: content.published_at,
  }
}
