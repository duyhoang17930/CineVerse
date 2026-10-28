import { withStaffCommand, type Pool, type PoolClient } from '@cineverse/database'
import { createHash } from 'node:crypto'
import { HttpError } from '@cineverse/http'
import type {
  AdminCatalogAuditEvent,
  AdminCatalogContentDraftInput,
  AdminCatalogContentDraftUpdate,
  AdminCatalogContentKind,
  AdminCatalogContentQuery,
  AdminCatalogMovieDraftInput,
  AdminCatalogMovieDraftUpdate,
  AdminCatalogMovieStatus,
  AdminCatalogMoviesQuery,
  AdminCatalogVersionCommand,
  AdminCatalogWorkflowCommand,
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

interface StaffVersionSummary {
  id: string
  version: number
  status: AdminCatalogMovieStatus
  updatedAt: string
  publishedAt: string | null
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
    [
      filters.locale,
      filters.status ?? null,
      filters.q ?? null,
      filters.cursor ?? null,
      filters.limit + 1,
    ],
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
  credits: Array<{
    displayName: string
    role: 'cast' | 'director' | 'writer' | 'producer' | 'composer'
    characterName: string | null
  }>
  artworks: Array<{
    variant: 'poster' | 'landscape' | 'hero'
    altText: string
    rightsStatus: 'unverified' | 'approved' | 'rejected' | 'expired'
    rightsOwner: string | null
    licenseReference: string | null
    rightsStart: string | null
    rightsEnd: string | null
  }>
  versionHistory: StaffVersionSummary[]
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
    versionHistory: StaffVersionSummary[]
  }>(
    `select movie.id, movie.slug, movie.locale, movie.version, movie.title,
      movie.release_date::text as "releaseDate", movie.release_status as "releaseStatus",
      movie.status, movie.updated_at::text as "updatedAt", movie.synopsis,
      movie.duration_minutes as "durationMinutes", movie.age_rating as "ageRating",
      movie.score::float8 as score, movie.score_source as "scoreSource",
      movie.source_owner as "sourceOwner", movie.source_reference as "sourceReference",
      movie.published_at::text as "publishedAt", movie.created_at::text as "createdAt",
      coalesce((select jsonb_agg(jsonb_build_object(
        'id', versioned.id, 'version', versioned.version, 'status', versioned.status,
        'updatedAt', versioned.updated_at::text, 'publishedAt', versioned.published_at::text
      ) order by versioned.version desc) from (
        select id, version, status, updated_at, published_at from catalog.movies
        where version_group_id = movie.version_group_id order by version desc limit 50
      ) versioned), '[]'::jsonb) as "versionHistory"
     from catalog.movies movie where movie.id = $1`,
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
    [
      filters.kind,
      filters.locale,
      filters.status ?? null,
      filters.q ?? null,
      filters.cursor ?? null,
      filters.limit + 1,
    ],
  )
  return result.rows
}

export async function getStaffContentById(
  pool: Pool,
  contentId: string,
): Promise<
  | (StaffContentSummary & {
      bodyMarkdown: string
      sourceOwner: string | null
      sourceReference: string | null
      validUntil: string | null
      createdAt: string
      versionHistory: StaffVersionSummary[]
    })
  | null
> {
  const result = await pool.query<
    StaffContentSummary & {
      bodyMarkdown: string
      sourceOwner: string | null
      sourceReference: string | null
      validUntil: string | null
      createdAt: string
      versionHistory: StaffVersionSummary[]
    }
  >(
    `select record.id, record.kind, record.slug, record.locale, record.version,
      record.title, record.summary, record.category, record.status,
      record.body_markdown as "bodyMarkdown", record.source_owner as "sourceOwner",
      record.source_reference as "sourceReference", record.effective_at::text as "effectiveAt",
      record.published_at::text as "publishedAt", record.valid_until::text as "validUntil",
      record.created_at::text as "createdAt", record.updated_at::text as "updatedAt",
      coalesce((select jsonb_agg(jsonb_build_object(
        'id', versioned.id, 'version', versioned.version, 'status', versioned.status,
        'updatedAt', versioned.updated_at::text, 'publishedAt', versioned.published_at::text
      ) order by versioned.version desc) from (
        select id, version, status, updated_at, published_at from catalog.content_entries
        where version_group_id = record.version_group_id
        order by version desc limit 50
      ) versioned), '[]'::jsonb) as "versionHistory"
     from catalog.content_entries record where record.id = $1`,
    [contentId],
  )
  return result.rows[0] ?? null
}

export async function listStaffCatalogAudit(
  pool: Pool,
  input: { entityType: 'movie' | 'content_entry'; entityId: string },
): Promise<AdminCatalogAuditEvent[]> {
  const result = await pool.query<{
    id: string
    action: AdminCatalogAuditEvent['action']
    actorId: string | null
    permission: string | null
    reasonCode: string | null
    requestId: string | null
    occurredAt: string
  }>(
    `select id::text as id, action, actor_id::text as "actorId",
       permission_name as permission, reason_code as "reasonCode",
       request_id::text as "requestId", occurred_at::text as "occurredAt"
     from catalog.audit_log
     where entity_type = $1 and entity_id = $2
     order by id desc limit 50`,
    [input.entityType, input.entityId],
  )
  const target = input.entityType === 'movie' ? 'Movie' : 'Editorial content'
  return result.rows.map((event) => ({
    id: event.id,
    action: event.action,
    target,
    actorLabel: event.actorId ? 'Staff member' : 'Catalog owner or import workflow',
    permission: event.permission,
    result: 'accepted',
    reasonCode: event.reasonCode,
    requestId: event.requestId,
    occurredAt: event.occurredAt,
  }))
}

export async function createStaffMovieDraft(
  pool: Pool,
  input: {
    actorId: string
    requestId: string
    idempotencyKey: string
    movie: AdminCatalogMovieDraftInput
  },
): Promise<{ data: NonNullable<Awaited<ReturnType<typeof getStaffMovieById>>>; replay: boolean }> {
  const keyHash = sha256(input.idempotencyKey)
  const fingerprint = sha256(JSON.stringify(input.movie))
  let outcome: { id: string; replay: boolean }
  try {
    outcome = await withStaffCommand(
      pool,
      {
        actorId: input.actorId,
        requestId: input.requestId,
        permission: 'catalog.content.edit',
      },
      async (client) => {
        const replay = await findStaffIdempotency(
          client,
          input.actorId,
          keyHash,
          fingerprint,
          'movie',
        )
        if (replay) return { id: replay, replay: true }

        const movie = input.movie
        const inserted = await client.query<{ id: string }>(
          `insert into catalog.movies
            (slug, locale, title, synopsis, release_date, duration_minutes, age_rating,
             score, score_source, release_status, source_owner, source_reference)
           values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
           returning id`,
          [
            movie.slug,
            movie.locale,
            movie.title,
            movie.synopsis,
            movie.releaseDate,
            movie.durationMinutes,
            movie.ageRating,
            movie.score,
            movie.scoreSource,
            movie.releaseStatus,
            movie.sourceOwner,
            movie.sourceReference,
          ],
        )
        const id = inserted.rows[0]!.id
        await replaceMovieDraftRelations(client, id, movie)
        await insertStaffIdempotency(client, {
          actorId: input.actorId,
          keyHash,
          fingerprint,
          entityType: 'movie',
          entityId: id,
          action: 'created',
        })
        return { id, replay: false }
      },
    )
  } catch (error) {
    throw mapCatalogMutationError(error)
  }

  const data = await getStaffMovieById(pool, outcome.id)
  if (!data) throw new Error('Created catalog movie draft could not be read')
  return { data, replay: outcome.replay }
}

export async function updateStaffMovieDraft(
  pool: Pool,
  input: {
    actorId: string
    requestId: string
    idempotencyKey: string
    movieId: string
    movie: AdminCatalogMovieDraftUpdate
  },
): Promise<{ data: NonNullable<Awaited<ReturnType<typeof getStaffMovieById>>>; replay: boolean }> {
  const keyHash = sha256(input.idempotencyKey)
  const fingerprint = sha256(JSON.stringify({ movieId: input.movieId, movie: input.movie }))
  let outcome: { id: string; replay: boolean }
  try {
    outcome = await withStaffCommand(
      pool,
      {
        actorId: input.actorId,
        requestId: input.requestId,
        permission: 'catalog.content.edit',
      },
      async (client) => {
        const replay = await findStaffIdempotency(
          client,
          input.actorId,
          keyHash,
          fingerprint,
          'movie',
        )
        if (replay) return { id: replay, replay: true }

        await requireEditableDraft(client, 'catalog.movies', input.movieId)
        const movie = input.movie
        await client.query("select set_config('cineverse.audit_relations_changed', 'true', true)")
        const updated = await client.query<{ id: string }>(
          `update catalog.movies set
             slug = $2, locale = $3, title = $4, synopsis = $5, release_date = $6,
             duration_minutes = $7, age_rating = $8, score = $9, score_source = $10,
             release_status = $11, source_owner = $12, source_reference = $13,
             updated_at = clock_timestamp()
           where id = $1 and status in ('draft', 'changes_requested')
             and updated_at = $14::timestamptz
           returning id`,
          [
            input.movieId,
            movie.slug,
            movie.locale,
            movie.title,
            movie.synopsis,
            movie.releaseDate,
            movie.durationMinutes,
            movie.ageRating,
            movie.score,
            movie.scoreSource,
            movie.releaseStatus,
            movie.sourceOwner,
            movie.sourceReference,
            movie.expectedUpdatedAt,
          ],
        )
        if (!updated.rowCount) {
          throw new HttpError(
            409,
            'CATALOG_VERSION_CONFLICT',
            'Reload this draft before saving again.',
          )
        }
        await replaceMovieDraftRelations(client, input.movieId, movie)
        await insertStaffIdempotency(client, {
          actorId: input.actorId,
          keyHash,
          fingerprint,
          entityType: 'movie',
          entityId: input.movieId,
          action: 'updated',
        })
        return { id: input.movieId, replay: false }
      },
    )
  } catch (error) {
    throw mapCatalogMutationError(error)
  }

  const data = await getStaffMovieById(pool, outcome.id)
  if (!data) throw new Error('Updated catalog movie draft could not be read')
  return { data, replay: outcome.replay }
}

export async function createStaffContentDraft(
  pool: Pool,
  input: {
    actorId: string
    requestId: string
    idempotencyKey: string
    content: AdminCatalogContentDraftInput
  },
): Promise<{
  data: NonNullable<Awaited<ReturnType<typeof getStaffContentById>>>
  replay: boolean
}> {
  const keyHash = sha256(input.idempotencyKey)
  const fingerprint = sha256(JSON.stringify(input.content))
  let outcome: { id: string; replay: boolean }
  try {
    outcome = await withStaffCommand(
      pool,
      {
        actorId: input.actorId,
        requestId: input.requestId,
        permission: 'catalog.content.edit',
      },
      async (client) => {
        const replay = await findStaffIdempotency(
          client,
          input.actorId,
          keyHash,
          fingerprint,
          'content_entry',
        )
        if (replay) return { id: replay, replay: true }

        const content = input.content
        const inserted = await client.query<{ id: string }>(
          `insert into catalog.content_entries
            (kind, slug, locale, title, summary, body_markdown, category, source_owner,
             source_reference, effective_at, valid_until)
           values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
           returning id`,
          [
            content.kind,
            content.slug,
            content.locale,
            content.title,
            content.summary,
            content.bodyMarkdown,
            content.category,
            content.sourceOwner,
            content.sourceReference,
            content.effectiveAt,
            content.validUntil,
          ],
        )
        const id = inserted.rows[0]!.id
        await insertStaffIdempotency(client, {
          actorId: input.actorId,
          keyHash,
          fingerprint,
          entityType: 'content_entry',
          entityId: id,
          action: 'created',
        })
        return { id, replay: false }
      },
    )
  } catch (error) {
    throw mapCatalogMutationError(error)
  }

  const data = await getStaffContentById(pool, outcome.id)
  if (!data) throw new Error('Created editorial draft could not be read')
  return { data, replay: outcome.replay }
}

export async function updateStaffContentDraft(
  pool: Pool,
  input: {
    actorId: string
    requestId: string
    idempotencyKey: string
    contentId: string
    content: AdminCatalogContentDraftUpdate
  },
): Promise<{
  data: NonNullable<Awaited<ReturnType<typeof getStaffContentById>>>
  replay: boolean
}> {
  const keyHash = sha256(input.idempotencyKey)
  const fingerprint = sha256(JSON.stringify({ contentId: input.contentId, content: input.content }))
  let outcome: { id: string; replay: boolean }
  try {
    outcome = await withStaffCommand(
      pool,
      {
        actorId: input.actorId,
        requestId: input.requestId,
        permission: 'catalog.content.edit',
      },
      async (client) => {
        const replay = await findStaffIdempotency(
          client,
          input.actorId,
          keyHash,
          fingerprint,
          'content_entry',
        )
        if (replay) return { id: replay, replay: true }

        await requireEditableDraft(client, 'catalog.content_entries', input.contentId)
        const content = input.content
        const updated = await client.query<{ id: string }>(
          `update catalog.content_entries set
             kind = $2, slug = $3, locale = $4, title = $5, summary = $6,
             body_markdown = $7, category = $8, source_owner = $9,
             source_reference = $10, effective_at = $11, valid_until = $12,
             updated_at = clock_timestamp()
           where id = $1 and status in ('draft', 'changes_requested')
             and updated_at = $13::timestamptz
           returning id`,
          [
            input.contentId,
            content.kind,
            content.slug,
            content.locale,
            content.title,
            content.summary,
            content.bodyMarkdown,
            content.category,
            content.sourceOwner,
            content.sourceReference,
            content.effectiveAt,
            content.validUntil,
            content.expectedUpdatedAt,
          ],
        )
        if (!updated.rowCount) {
          throw new HttpError(
            409,
            'CATALOG_VERSION_CONFLICT',
            'Reload this draft before saving again.',
          )
        }
        await insertStaffIdempotency(client, {
          actorId: input.actorId,
          keyHash,
          fingerprint,
          entityType: 'content_entry',
          entityId: input.contentId,
          action: 'updated',
        })
        return { id: input.contentId, replay: false }
      },
    )
  } catch (error) {
    throw mapCatalogMutationError(error)
  }

  const data = await getStaffContentById(pool, outcome.id)
  if (!data) throw new Error('Updated editorial draft could not be read')
  return { data, replay: outcome.replay }
}

type StaffCatalogEntity = 'movie' | 'content_entry'
type StaffCatalogWorkflowAction = AdminCatalogWorkflowCommand['action']
type StaffIdempotencyAction =
  | 'created'
  | 'updated'
  | 'submitted'
  | 'changes_requested'
  | 'published'
  | 'archived'
  | 'reopened'
  | 'version_created'

const workflowActionState: Record<StaffCatalogWorkflowAction, AdminCatalogMovieStatus> = {
  submit_for_review: 'in_review',
  request_changes: 'changes_requested',
  return_to_draft: 'draft',
  publish: 'published',
  archive: 'archived',
}

const workflowActionPermission: Record<StaffCatalogWorkflowAction, string> = {
  submit_for_review: 'catalog.content.review',
  request_changes: 'catalog.content.review',
  return_to_draft: 'catalog.content.edit',
  publish: 'catalog.content.publish',
  archive: 'catalog.content.archive',
}

const workflowAuditAction: Record<StaffCatalogWorkflowAction, string> = {
  submit_for_review: 'submitted',
  request_changes: 'changes_requested',
  return_to_draft: 'reopened',
  publish: 'published',
  archive: 'archived',
}

export async function transitionStaffCatalogRecord(
  pool: Pool,
  input: {
    actorId: string
    requestId: string
    idempotencyKey: string
    entityType: StaffCatalogEntity
    entityId: string
    command: AdminCatalogWorkflowCommand
  },
): Promise<{
  data:
    | NonNullable<Awaited<ReturnType<typeof getStaffMovieById>>>
    | NonNullable<Awaited<ReturnType<typeof getStaffContentById>>>
  replay: boolean
}> {
  const table = input.entityType === 'movie' ? 'catalog.movies' : 'catalog.content_entries'
  const keyHash = sha256(input.idempotencyKey)
  const fingerprint = sha256(
    JSON.stringify({
      entityType: input.entityType,
      entityId: input.entityId,
      command: input.command,
    }),
  )
  const permission = workflowActionPermission[input.command.action]
  let replay = false
  try {
    await withStaffCommand(
      pool,
      {
        actorId: input.actorId,
        requestId: input.requestId,
        permission,
        reasonCode: input.command.reasonCode,
      },
      async (client) => {
        const previous = await findStaffIdempotency(
          client,
          input.actorId,
          keyHash,
          fingerprint,
          input.entityType,
        )
        if (previous) {
          replay = true
          return
        }
        const current = await client.query<{ status: AdminCatalogMovieStatus; updated_at: string }>(
          `select status, updated_at::text as updated_at from ${table} where id = $1 for update`,
          [input.entityId],
        )
        if (!current.rows[0]) {
          throw new HttpError(404, 'CATALOG_RECORD_NOT_FOUND', 'The catalog record was not found.')
        }
        if (current.rows[0].updated_at !== input.command.expectedUpdatedAt) {
          throw new HttpError(
            409,
            'CATALOG_VERSION_CONFLICT',
            'Reload this record before continuing.',
          )
        }
        const nextStatus = workflowActionState[input.command.action]
        const updated = await client.query<{ changed: boolean }>(
          'select catalog.apply_staff_transition($1, $2, $3, $4::timestamptz) as changed',
          [input.entityType, input.entityId, nextStatus, input.command.expectedUpdatedAt],
        )
        if (!updated.rows[0]?.changed) {
          throw new HttpError(
            409,
            'CATALOG_VERSION_CONFLICT',
            'Reload this record before continuing.',
          )
        }
        await insertStaffIdempotency(client, {
          actorId: input.actorId,
          keyHash,
          fingerprint,
          entityType: input.entityType,
          entityId: input.entityId,
          action: workflowAuditAction[input.command.action] as StaffIdempotencyAction,
        })
      },
    )
  } catch (error) {
    throw mapCatalogMutationError(error)
  }
  const data =
    input.entityType === 'movie'
      ? await getStaffMovieById(pool, input.entityId)
      : await getStaffContentById(pool, input.entityId)
  if (!data) throw new Error('Updated catalog record could not be read')
  return { data, replay }
}

export async function createStaffMovieVersion(
  pool: Pool,
  input: {
    actorId: string
    requestId: string
    idempotencyKey: string
    movieId: string
    command: AdminCatalogVersionCommand
  },
): Promise<{ data: NonNullable<Awaited<ReturnType<typeof getStaffMovieById>>>; replay: boolean }> {
  const keyHash = sha256(input.idempotencyKey)
  const fingerprint = sha256(JSON.stringify({ movieId: input.movieId, command: input.command }))
  let outcome: { id: string; replay: boolean }
  try {
    outcome = await withStaffCommand(
      pool,
      {
        actorId: input.actorId,
        requestId: input.requestId,
        permission: 'catalog.content.edit',
        reasonCode: input.command.reasonCode,
      },
      async (client) => {
        const replay = await findStaffIdempotency(
          client,
          input.actorId,
          keyHash,
          fingerprint,
          'movie',
        )
        if (replay) return { id: replay, replay: true }
        const source = await client.query<{
          slug: string
          locale: string
          versionGroupId: string
          status: string
          updatedAt: string
        }>(
          `select slug, locale, version_group_id as "versionGroupId", status, updated_at::text as "updatedAt"
           from catalog.movies where id = $1 for update`,
          [input.movieId],
        )
        const row = source.rows[0]
        if (!row)
          throw new HttpError(404, 'CATALOG_RECORD_NOT_FOUND', 'The movie record was not found.')
        if (row.updatedAt !== input.command.expectedUpdatedAt) {
          throw new HttpError(
            409,
            'CATALOG_VERSION_CONFLICT',
            'Reload this movie before creating a version.',
          )
        }
        if (row.status !== 'published') {
          throw new HttpError(
            409,
            'CATALOG_VERSION_SOURCE_INVALID',
            'New versions can only be created from published movies.',
          )
        }
        await client.query('select pg_advisory_xact_lock(hashtextextended($1, 0))', [
          `catalog.movie.version:${row.versionGroupId}`,
        ])
        const inserted = await client.query<{ id: string }>(
          `insert into catalog.movies
            (slug, version_group_id, version, locale, title, synopsis, release_date, duration_minutes, age_rating,
             score, score_source, release_status, source_owner, source_reference)
           select slug, version_group_id,
             (select coalesce(max(version), 0) + 1 from catalog.movies where version_group_id = source.version_group_id),
             locale, title, synopsis, release_date, duration_minutes, age_rating, score, score_source,
             release_status, source_owner, source_reference
           from catalog.movies source where id = $1 returning id`,
          [input.movieId],
        )
        const id = inserted.rows[0]!.id
        await client.query(
          'insert into catalog.movie_genres (movie_id, locale, genre_slug) select $1, locale, genre_slug from catalog.movie_genres where movie_id = $2',
          [id, input.movieId],
        )
        await client.query(
          'insert into catalog.movie_credits (movie_id, display_name, role, character_name, position) select $1, display_name, role, character_name, position from catalog.movie_credits where movie_id = $2',
          [id, input.movieId],
        )
        await client.query(
          'insert into catalog.movie_artworks (movie_id, asset_id, variant, position) select $1, asset_id, variant, position from catalog.movie_artworks where movie_id = $2',
          [id, input.movieId],
        )
        await insertStaffIdempotency(client, {
          actorId: input.actorId,
          keyHash,
          fingerprint,
          entityType: 'movie',
          entityId: id,
          action: 'version_created',
        })
        return { id, replay: false }
      },
    )
  } catch (error) {
    throw mapCatalogMutationError(error)
  }
  const data = await getStaffMovieById(pool, outcome.id)
  if (!data) throw new Error('Created movie version could not be read')
  return { data, replay: outcome.replay }
}

export async function createStaffContentVersion(
  pool: Pool,
  input: {
    actorId: string
    requestId: string
    idempotencyKey: string
    contentId: string
    command: AdminCatalogVersionCommand
  },
): Promise<{
  data: NonNullable<Awaited<ReturnType<typeof getStaffContentById>>>
  replay: boolean
}> {
  const keyHash = sha256(input.idempotencyKey)
  const fingerprint = sha256(JSON.stringify({ contentId: input.contentId, command: input.command }))
  let outcome: { id: string; replay: boolean }
  try {
    outcome = await withStaffCommand(
      pool,
      {
        actorId: input.actorId,
        requestId: input.requestId,
        permission: 'catalog.content.edit',
        reasonCode: input.command.reasonCode,
      },
      async (client) => {
        const replay = await findStaffIdempotency(
          client,
          input.actorId,
          keyHash,
          fingerprint,
          'content_entry',
        )
        if (replay) return { id: replay, replay: true }
        const source = await client.query<{
          kind: AdminCatalogContentKind
          slug: string
          locale: string
          versionGroupId: string
          status: string
          updatedAt: string
        }>(
          `select kind, slug, locale, version_group_id as "versionGroupId", status, updated_at::text as "updatedAt"
           from catalog.content_entries where id = $1 for update`,
          [input.contentId],
        )
        const row = source.rows[0]
        if (!row)
          throw new HttpError(
            404,
            'CATALOG_RECORD_NOT_FOUND',
            'The editorial record was not found.',
          )
        if (row.updatedAt !== input.command.expectedUpdatedAt) {
          throw new HttpError(
            409,
            'CATALOG_VERSION_CONFLICT',
            'Reload this record before creating a version.',
          )
        }
        if (row.status !== 'published') {
          throw new HttpError(
            409,
            'CATALOG_VERSION_SOURCE_INVALID',
            'New versions can only be created from published content.',
          )
        }
        await client.query('select pg_advisory_xact_lock(hashtextextended($1, 0))', [
          `catalog.content.version:${row.versionGroupId}`,
        ])
        const inserted = await client.query<{ id: string }>(
          `insert into catalog.content_entries
            (kind, slug, version_group_id, locale, version, title, summary, body_markdown, category, source_owner,
             source_reference, effective_at, valid_until)
           select kind, slug, version_group_id, locale,
             (select coalesce(max(version), 0) + 1 from catalog.content_entries where version_group_id = source.version_group_id),
             title, summary, body_markdown, category, source_owner, source_reference, effective_at, valid_until
           from catalog.content_entries source where id = $1 returning id`,
          [input.contentId],
        )
        const id = inserted.rows[0]!.id
        await insertStaffIdempotency(client, {
          actorId: input.actorId,
          keyHash,
          fingerprint,
          entityType: 'content_entry',
          entityId: id,
          action: 'version_created',
        })
        return { id, replay: false }
      },
    )
  } catch (error) {
    throw mapCatalogMutationError(error)
  }
  const data = await getStaffContentById(pool, outcome.id)
  if (!data) throw new Error('Created editorial version could not be read')
  return { data, replay: outcome.replay }
}

async function findStaffIdempotency(
  client: PoolClient,
  actorId: string,
  keyHash: string,
  fingerprint: string,
  entityType: 'movie' | 'content_entry',
): Promise<string | null> {
  await client.query('select pg_advisory_xact_lock(hashtextextended($1, 0))', [
    `${actorId}:${keyHash}`,
  ])
  const previous = await client.query<{
    request_fingerprint: string
    entity_type: 'movie' | 'content_entry'
    entity_id: string
  }>(
    'select request_fingerprint, entity_type, entity_id from catalog.staff_idempotency ' +
      'where staff_id = $1 and key_hash = $2 for update',
    [actorId, keyHash],
  )
  const row = previous.rows[0]
  if (!row) return null
  if (row.request_fingerprint !== fingerprint || row.entity_type !== entityType) {
    throw new HttpError(409, 'IDEMPOTENCY_KEY_REUSED', 'Use a new request key for this change.')
  }
  return row.entity_id
}

async function replaceMovieDraftRelations(
  client: PoolClient,
  movieId: string,
  movie: AdminCatalogMovieDraftInput,
): Promise<void> {
  await client.query('delete from catalog.movie_genres where movie_id = $1', [movieId])
  await client.query('delete from catalog.movie_credits where movie_id = $1', [movieId])
  for (const genreSlug of movie.genreSlugs) {
    await client.query(
      'insert into catalog.movie_genres (movie_id, locale, genre_slug) values ($1, $2, $3)',
      [movieId, movie.locale, genreSlug],
    )
  }
  for (const [position, credit] of movie.credits.entries()) {
    await client.query(
      'insert into catalog.movie_credits (movie_id, display_name, role, character_name, position) ' +
        'values ($1, $2, $3, $4, $5)',
      [movieId, credit.displayName, credit.role, credit.characterName, position],
    )
  }
}

async function insertStaffIdempotency(
  client: PoolClient,
  input: {
    actorId: string
    keyHash: string
    fingerprint: string
    entityType: 'movie' | 'content_entry'
    entityId: string
    action: StaffIdempotencyAction
  },
): Promise<void> {
  await client.query(
    'insert into catalog.staff_idempotency ' +
      '(staff_id, key_hash, request_fingerprint, entity_type, entity_id, action) ' +
      'values ($1, $2, $3, $4, $5, $6)',
    [
      input.actorId,
      input.keyHash,
      input.fingerprint,
      input.entityType,
      input.entityId,
      input.action,
    ],
  )
}

async function requireEditableDraft(
  client: PoolClient,
  table: 'catalog.movies' | 'catalog.content_entries',
  recordId: string,
): Promise<void> {
  const result = await client.query<{ status: AdminCatalogMovieStatus }>(
    `select status from ${table} where id = $1 for update`,
    [recordId],
  )
  const status = result.rows[0]?.status
  if (!status)
    throw new HttpError(404, 'CATALOG_RECORD_NOT_FOUND', 'The catalog draft was not found.')
  if (!['draft', 'changes_requested'].includes(status)) {
    throw new HttpError(409, 'CATALOG_DRAFT_LOCKED', 'Only drafts can be edited.')
  }
}

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex')
}

function mapCatalogMutationError(error: unknown): Error {
  if (error && typeof error === 'object' && 'code' in error) {
    const code = (error as { code?: unknown }).code
    if (code === '23505') {
      return new HttpError(
        409,
        'CATALOG_VERSION_EXISTS',
        'A record already uses this slug and locale.',
      )
    }
    if (code === '23514' || code === '23503' || code === '22007' || code === '22008') {
      return new HttpError(400, 'CATALOG_DRAFT_INVALID', 'Check the submitted catalog fields.')
    }
    if (code === 'P0001') {
      return new HttpError(
        409,
        'CATALOG_TRANSITION_INVALID',
        'This record cannot make that workflow change from its current state.',
      )
    }
  }
  return error instanceof Error ? error : new Error('Catalog draft operation failed')
}

export async function listMovies(pool: Pool, filters: MovieFilters): Promise<MovieRow[]> {
  const result = await pool.query<MovieRow>(
    `
      with selected as (
        select distinct on (m.slug) m.*
        from catalog.movies m
        where m.status = 'published'
          and not exists (
            select 1 from catalog.movies retired
            where retired.version_group_id = m.version_group_id
              and retired.status in ('published', 'archived') and retired.version > m.version
          )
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
        and not exists (
          select 1 from catalog.movies retired
          where retired.version_group_id = m.version_group_id
            and retired.status in ('published', 'archived') and retired.version > m.version
        )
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
        join catalog.movies linked
          on linked.id = entry.movie_id and linked.locale = shelf.locale
        join lateral (
          select current_version.* from catalog.movies current_version
          where current_version.version_group_id = linked.version_group_id
            and current_version.status = 'published'
            and not exists (
              select 1 from catalog.movies retired
              where retired.version_group_id = current_version.version_group_id
                and retired.status in ('published', 'archived') and retired.version > current_version.version
            )
          order by current_version.published_at desc, current_version.version desc
          limit 1
        ) m on true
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
          and not exists (
            select 1 from catalog.content_entries retired
            where retired.version_group_id = entry.version_group_id
              and retired.status in ('published', 'archived') and retired.version > entry.version
          )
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
        and not exists (
          select 1 from catalog.content_entries retired
          where retired.version_group_id = entry.version_group_id
            and retired.status in ('published', 'archived') and retired.version > entry.version
        )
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
