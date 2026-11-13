import { createHash } from 'node:crypto'
import { withStaffCommand, type Pool, type PoolClient } from '@cineverse/database'
import {
  adminSourceMediaMaxStills,
  extractYoutubeVideoId,
  isYoutubeUrl,
  normalizeYoutubeUrl,
  youtubeThumbnailUrl,
  type AdminSourceMediaAuditEvent,
  type AdminSourceMediaCreate,
  type AdminSourceMediaDelete,
  type AdminSourceMediaItem,
  type AdminSourceMediaKind,
  type AdminSourceMediaRecord,
  type AdminSourceMediaRightsStatus,
  type AdminSourceMediaUpdate,
} from '@cineverse/contracts'
import { HttpError } from '@cineverse/http'

export type SourceMediaEntity = 'movie' | 'content_entry'

const permission = 'catalog.media.upload'

interface SourceMediaRow {
  id: string
  movie_id: string | null
  content_id: string | null
  media_kind: AdminSourceMediaKind
  position: number
  source_url: string
  source_page_url: string | null
  cloudinary_url: string | null
  source_owner: string
  rights_status: AdminSourceMediaRightsStatus
  captured_at: string
  updated_at: string
}

const rowFields = `id, movie_id, content_id, media_kind, position, source_url, source_page_url,
  cloudinary_url, source_owner, rights_status, captured_at::text as captured_at,
  updated_at::text as updated_at`

interface StaffInput {
  actorId: string
  requestId: string
  idempotencyKey: string
}

/* ---------------------------------------------------------------- reads */

export async function readSourceMediaRecord(
  pool: Pool | PoolClient,
  entityType: SourceMediaEntity,
  entityId: string,
): Promise<AdminSourceMediaRecord | null> {
  const table = entityType === 'movie' ? 'catalog.movies' : 'catalog.content_entries'
  const result = await pool.query<{ id: string; title: string; status: string }>(
    `select id, title, status from ${table} where id = $1`,
    [entityId],
  )
  const row = result.rows[0]
  if (!row) return null
  return {
    id: row.id,
    entityType,
    title: row.title,
    status: row.status,
    live: row.status === 'published',
  }
}

export async function listSourceMedia(
  pool: Pool,
  entityType: SourceMediaEntity,
  entityId: string,
): Promise<AdminSourceMediaItem[]> {
  const column = entityType === 'movie' ? 'movie_id' : 'content_id'
  const result = await pool.query<SourceMediaRow>(
    `select ${rowFields} from catalog.source_media_references
     where ${column} = $1
     order by array_position(array['poster','landscape','cover','trailer','still'], media_kind), position`,
    [entityId],
  )
  return result.rows.map(toItem)
}

export async function listSourceMediaAudit(
  pool: Pool,
  entityType: SourceMediaEntity,
  entityId: string,
): Promise<AdminSourceMediaAuditEvent[]> {
  const result = await pool.query<{
    id: string
    media_id: string
    media_kind: AdminSourceMediaKind
    action: 'created' | 'updated' | 'deleted'
    before_state: Record<string, unknown> | null
    after_state: Record<string, unknown> | null
    actor_id: string | null
    permission_name: string | null
    reason_code: string | null
    request_id: string | null
    occurred_at: string
  }>(
    `select id::text as id, media_id, media_kind, action, before_state, after_state, actor_id,
       permission_name, reason_code, request_id, occurred_at::text as occurred_at
     from catalog.source_media_audit
     where entity_type = $1 and entity_id = $2
     order by occurred_at desc, id desc
     limit 100`,
    [entityType, entityId],
  )
  return result.rows.map((row) => ({
    id: row.id,
    mediaId: row.media_id,
    kind: row.media_kind,
    action: row.action,
    before: auditState(row.before_state),
    after: auditState(row.after_state),
    actorId: row.actor_id,
    permission: row.permission_name,
    reasonCode: row.reason_code,
    requestId: row.request_id,
    occurredAt: row.occurred_at,
  }))
}

export async function listPosterThumbnails(
  pool: Pool,
  movieIds: string[],
): Promise<Array<{ movieId: string; posterUrl: string | null }>> {
  const result = await pool.query<{ movie_id: string; url: string }>(
    `select distinct on (movie_id) movie_id, coalesce(cloudinary_url, source_url) as url
     from catalog.source_media_references
     where movie_id = any($1::uuid[]) and rights_status <> 'rejected'
       and media_kind in ('poster', 'landscape')
     order by movie_id, (media_kind = 'poster') desc`,
    [movieIds],
  )
  const urls = new Map(result.rows.map((row) => [row.movie_id, row.url]))
  return movieIds.map((movieId) => ({ movieId, posterUrl: urls.get(movieId) ?? null }))
}

/* ------------------------------------------------------------ commands */

export async function createSourceMedia(
  pool: Pool,
  input: StaffInput & {
    entityType: SourceMediaEntity
    entityId: string
    command: AdminSourceMediaCreate & { cloudinaryUrl?: string | null }
    fingerprintExtra?: unknown
  },
): Promise<{ data: AdminSourceMediaItem; replay: boolean }> {
  const keyHash = sha256(input.idempotencyKey)
  const fingerprint = sha256(
    JSON.stringify({
      op: 'create',
      entityType: input.entityType,
      entityId: input.entityId,
      command: input.command,
      extra: input.fingerprintExtra ?? null,
    }),
  )
  const sourceUrl = normalizeMediaUrl(input.command.kind, input.command.url)
  try {
    return await withStaffCommand(
      pool,
      {
        actorId: input.actorId,
        requestId: input.requestId,
        permission,
        reasonCode: input.command.reasonCode,
      },
      async (client) => {
        const previous = await findIdempotency(client, input.actorId, keyHash, fingerprint)
        if (previous) return { data: await requireItem(client, previous), replay: true }
        await lockOwner(client, input.entityType, input.entityId)
        if (!(await readSourceMediaRecord(client, input.entityType, input.entityId))) {
          throw new HttpError(404, 'CATALOG_RECORD_NOT_FOUND', 'Không tìm thấy hồ sơ danh mục.')
        }
        const column = input.entityType === 'movie' ? 'movie_id' : 'content_id'
        const existing = await client.query<{ position: number }>(
          `select position from catalog.source_media_references
           where ${column} = $1 and media_kind = $2 order by position`,
          [input.entityId, input.command.kind],
        )
        let position = 0
        if (input.command.kind === 'still') {
          if (existing.rows.length >= adminSourceMediaMaxStills) {
            throw new HttpError(
              409,
              'SOURCE_MEDIA_GALLERY_FULL',
              `Thư viện ảnh đã đủ ${adminSourceMediaMaxStills} ảnh. Hãy xóa bớt trước khi thêm.`,
            )
          }
          const taken = new Set(existing.rows.map((row) => row.position))
          if (input.command.position !== undefined) {
            if (taken.has(input.command.position)) {
              throw new HttpError(409, 'SOURCE_MEDIA_SLOT_TAKEN', 'Vị trí ảnh này đã được dùng.')
            }
            position = input.command.position
          } else {
            position = existing.rows.length ? Math.max(...taken) + 1 : 0
            if (position > 99) {
              throw new HttpError(409, 'SOURCE_MEDIA_GALLERY_FULL', 'Hãy sắp xếp lại thư viện ảnh.')
            }
          }
        } else if (existing.rows.length) {
          throw new HttpError(
            409,
            'SOURCE_MEDIA_SLOT_TAKEN',
            'Hồ sơ đã có media loại này. Hãy thay thế media hiện tại thay vì thêm mới.',
          )
        }
        const inserted = await client.query<SourceMediaRow>(
          `insert into catalog.source_media_references
             (${column}, media_kind, position, source_url, source_page_url, source_owner,
              rights_status, cloudinary_url)
           values ($1, $2, $3, $4, $5, $6, $7, $8)
           returning ${rowFields}`,
          [
            input.entityId,
            input.command.kind,
            position,
            sourceUrl,
            input.command.sourcePageUrl ?? null,
            input.command.sourceOwner,
            input.command.rightsStatus,
            input.command.cloudinaryUrl ?? null,
          ],
        )
        const row = inserted.rows[0]!
        await insertIdempotency(client, input.actorId, keyHash, fingerprint, row.id, 'created')
        return { data: toItem(row), replay: false }
      },
    )
  } catch (error) {
    throw mapSourceMediaError(error)
  }
}

export async function updateSourceMedia(
  pool: Pool,
  input: StaffInput & {
    mediaId: string
    command: AdminSourceMediaUpdate & { cloudinaryUrl?: string | null }
    fingerprintExtra?: unknown
    /** When set, the media must belong to this record. */
    expectedOwner?: { entityType: SourceMediaEntity; entityId: string }
  },
): Promise<{ data: AdminSourceMediaItem; replay: boolean }> {
  const keyHash = sha256(input.idempotencyKey)
  const fingerprint = sha256(
    JSON.stringify({
      op: 'update',
      mediaId: input.mediaId,
      command: input.command,
      extra: input.fingerprintExtra ?? null,
    }),
  )
  try {
    return await withStaffCommand(
      pool,
      {
        actorId: input.actorId,
        requestId: input.requestId,
        permission,
        reasonCode: input.command.reasonCode,
      },
      async (client) => {
        const previous = await findIdempotency(client, input.actorId, keyHash, fingerprint)
        if (previous) return { data: await requireItem(client, previous), replay: true }
        const current = await lockMedia(client, input.mediaId)
        if (
          input.expectedOwner &&
          (input.expectedOwner.entityType === 'movie' ? current.movie_id : current.content_id) !==
            input.expectedOwner.entityId
        ) {
          throw new HttpError(409, 'SOURCE_MEDIA_OWNER_MISMATCH', 'Media không thuộc hồ sơ này.')
        }
        if (current.updated_at !== input.command.expectedUpdatedAt) throw conflict()

        const next = {
          sourceUrl: current.source_url,
          cloudinaryUrl: current.cloudinary_url,
          sourcePageUrl: current.source_page_url,
          sourceOwner: current.source_owner,
          rightsStatus: current.rights_status,
        }
        if (input.command.url !== undefined) {
          const url = normalizeMediaUrl(current.media_kind, input.command.url)
          if (url !== current.source_url || input.command.cloudinaryUrl !== undefined) {
            next.sourceUrl = url
            // A replaced image must not keep showing the old Cloudinary copy.
            next.cloudinaryUrl = input.command.cloudinaryUrl ?? null
          }
        }
        if (input.command.sourcePageUrl !== undefined)
          next.sourcePageUrl = input.command.sourcePageUrl
        if (input.command.sourceOwner !== undefined) next.sourceOwner = input.command.sourceOwner
        if (input.command.rightsStatus !== undefined) next.rightsStatus = input.command.rightsStatus

        if (input.command.position !== undefined && input.command.position !== current.position) {
          if (current.media_kind !== 'still') {
            throw new HttpError(
              400,
              'SOURCE_MEDIA_POSITION_INVALID',
              'Chỉ ảnh thư viện mới có thứ tự.',
            )
          }
          const column = current.movie_id ? 'movie_id' : 'content_id'
          // The unique slot constraint is deferrable, so one statement can swap two stills.
          await client.query(
            `update catalog.source_media_references
             set position = case when id = $1 then $3::smallint else $4::smallint end
             where media_kind = 'still' and ${column} = $2
               and (id = $1 or position = $3)`,
            [
              input.mediaId,
              current.movie_id ?? current.content_id,
              input.command.position,
              current.position,
            ],
          )
        }

        const updated = await client.query<SourceMediaRow>(
          `update catalog.source_media_references
           set source_url = $2, cloudinary_url = $3, source_page_url = $4, source_owner = $5,
               rights_status = $6
           where id = $1
           returning ${rowFields}`,
          [
            input.mediaId,
            next.sourceUrl,
            next.cloudinaryUrl,
            next.sourcePageUrl,
            next.sourceOwner,
            next.rightsStatus,
          ],
        )
        await insertIdempotency(
          client,
          input.actorId,
          keyHash,
          fingerprint,
          input.mediaId,
          'updated',
        )
        return { data: toItem(updated.rows[0]!), replay: false }
      },
    )
  } catch (error) {
    throw mapSourceMediaError(error)
  }
}

export async function deleteSourceMedia(
  pool: Pool,
  input: StaffInput & { mediaId: string; command: AdminSourceMediaDelete },
): Promise<{ data: { id: string; deleted: true }; replay: boolean }> {
  const keyHash = sha256(input.idempotencyKey)
  const fingerprint = sha256(
    JSON.stringify({ op: 'delete', mediaId: input.mediaId, command: input.command }),
  )
  try {
    return await withStaffCommand(
      pool,
      {
        actorId: input.actorId,
        requestId: input.requestId,
        permission,
        reasonCode: input.command.reasonCode,
      },
      async (client) => {
        const previous = await findIdempotency(client, input.actorId, keyHash, fingerprint)
        if (previous) return { data: { id: previous, deleted: true as const }, replay: true }
        const current = await lockMedia(client, input.mediaId)
        if (current.updated_at !== input.command.expectedUpdatedAt) throw conflict()
        await client.query('delete from catalog.source_media_references where id = $1', [
          input.mediaId,
        ])
        await insertIdempotency(
          client,
          input.actorId,
          keyHash,
          fingerprint,
          input.mediaId,
          'deleted',
        )
        return { data: { id: input.mediaId, deleted: true as const }, replay: false }
      },
    )
  } catch (error) {
    throw mapSourceMediaError(error)
  }
}

/**
 * Copies a record's source media onto a newly created version so the new version keeps its
 * posters, trailer, and gallery. Runs inside the caller's staff command transaction.
 */
export async function copySourceMediaToVersion(
  client: PoolClient,
  entityType: SourceMediaEntity,
  fromId: string,
  toId: string,
): Promise<void> {
  const column = entityType === 'movie' ? 'movie_id' : 'content_id'
  await client.query(
    `insert into catalog.source_media_references
       (${column}, media_kind, position, source_url, source_page_url, source_owner, rights_status,
        cloudinary_url)
     select $1, media_kind, position, source_url, source_page_url, source_owner, rights_status,
       cloudinary_url
     from catalog.source_media_references where ${column} = $2`,
    [toId, fromId],
  )
}

/* -------------------------------------------------------------- helpers */

/** Validates and canonicalises a staff-supplied URL for the given kind. */
export function normalizeMediaUrl(kind: AdminSourceMediaKind, value: string): string {
  const input = value.trim()
  if (kind === 'trailer') {
    const url = normalizeYoutubeUrl(input)
    if (!url) {
      throw new HttpError(
        400,
        'SOURCE_MEDIA_TRAILER_INVALID',
        'Trailer phải là liên kết YouTube hợp lệ (watch, youtu.be, shorts hoặc embed).',
      )
    }
    return url
  }
  let parsed: URL
  try {
    parsed = new URL(input)
  } catch {
    throw new HttpError(400, 'SOURCE_MEDIA_URL_INVALID', 'URL hình ảnh không hợp lệ.')
  }
  if (
    parsed.protocol !== 'https:' ||
    parsed.username ||
    parsed.password ||
    !parsed.hostname.includes('.') ||
    input.length > 2048
  ) {
    throw new HttpError(400, 'SOURCE_MEDIA_URL_INVALID', 'URL hình ảnh phải dùng https://.')
  }
  if (isYoutubeUrl(input)) {
    throw new HttpError(
      400,
      'SOURCE_MEDIA_URL_INVALID',
      'Liên kết YouTube chỉ dùng cho trailer, không dùng làm hình ảnh.',
    )
  }
  return parsed.toString()
}

function toItem(row: SourceMediaRow): AdminSourceMediaItem {
  const displayUrl = row.cloudinary_url ?? row.source_url
  const youtubeId = row.media_kind === 'trailer' ? extractYoutubeVideoId(row.source_url) : null
  return {
    id: row.id,
    entityType: row.movie_id ? 'movie' : 'content_entry',
    entityId: (row.movie_id ?? row.content_id)!,
    kind: row.media_kind,
    position: row.position,
    sourceUrl: row.source_url,
    sourcePageUrl: row.source_page_url,
    cloudinaryUrl: row.cloudinary_url,
    displayUrl,
    thumbnailUrl: row.media_kind === 'trailer' ? youtubeThumbnailUrl(row.source_url) : displayUrl,
    youtubeId,
    sourceOwner: row.source_owner,
    rightsStatus: row.rights_status,
    capturedAt: row.captured_at,
    updatedAt: row.updated_at,
  }
}

function auditState(value: Record<string, unknown> | null): AdminSourceMediaAuditEvent['before'] {
  if (!value) return null
  const text = (key: string) =>
    typeof value[key] === 'string' ? (value[key] as string) : undefined
  const nullableText = (key: string) =>
    value[key] === null ? null : typeof value[key] === 'string' ? (value[key] as string) : undefined
  const state: NonNullable<AdminSourceMediaAuditEvent['before']> = {}
  const kind = text('media_kind')
  if (kind && ['poster', 'landscape', 'trailer', 'cover', 'still'].includes(kind)) {
    state.kind = kind as AdminSourceMediaKind
  }
  if (typeof value.position === 'number') state.position = value.position
  const sourceUrl = text('source_url')
  if (sourceUrl !== undefined) state.sourceUrl = sourceUrl
  const sourcePageUrl = nullableText('source_page_url')
  if (sourcePageUrl !== undefined) state.sourcePageUrl = sourcePageUrl
  const cloudinaryUrl = nullableText('cloudinary_url')
  if (cloudinaryUrl !== undefined) state.cloudinaryUrl = cloudinaryUrl
  const sourceOwner = text('source_owner')
  if (sourceOwner !== undefined) state.sourceOwner = sourceOwner
  const rights = text('rights_status')
  if (rights === 'reference_only' || rights === 'licensed' || rights === 'rejected') {
    state.rightsStatus = rights
  }
  return state
}

async function lockOwner(client: PoolClient, entityType: SourceMediaEntity, entityId: string) {
  await client.query('select pg_advisory_xact_lock(hashtextextended($1, 0))', [
    `catalog.source_media:${entityType}:${entityId}`,
  ])
}

async function lockMedia(client: PoolClient, mediaId: string): Promise<SourceMediaRow> {
  const owner = await client.query<{ movie_id: string | null; content_id: string | null }>(
    'select movie_id, content_id from catalog.source_media_references where id = $1',
    [mediaId],
  )
  const ownerRow = owner.rows[0]
  if (!ownerRow) throw notFound()
  await lockOwner(
    client,
    ownerRow.movie_id ? 'movie' : 'content_entry',
    (ownerRow.movie_id ?? ownerRow.content_id)!,
  )
  const result = await client.query<SourceMediaRow>(
    `select ${rowFields} from catalog.source_media_references where id = $1 for update`,
    [mediaId],
  )
  const row = result.rows[0]
  if (!row) throw notFound()
  return row
}

async function requireItem(client: PoolClient, mediaId: string): Promise<AdminSourceMediaItem> {
  const result = await client.query<SourceMediaRow>(
    `select ${rowFields} from catalog.source_media_references where id = $1`,
    [mediaId],
  )
  const row = result.rows[0]
  if (!row) throw notFound()
  return toItem(row)
}

async function findIdempotency(
  client: PoolClient,
  actorId: string,
  keyHash: string,
  fingerprint: string,
): Promise<string | null> {
  await client.query('select pg_advisory_xact_lock(hashtextextended($1, 0))', [
    `${actorId}:${keyHash}`,
  ])
  const previous = await client.query<{
    request_fingerprint: string
    entity_type: string
    entity_id: string
  }>(
    'select request_fingerprint, entity_type, entity_id from catalog.staff_idempotency ' +
      'where staff_id = $1 and key_hash = $2',
    [actorId, keyHash],
  )
  const row = previous.rows[0]
  if (!row) return null
  if (row.request_fingerprint !== fingerprint || row.entity_type !== 'source_media') {
    throw new HttpError(409, 'IDEMPOTENCY_KEY_REUSED', 'Hãy dùng mã yêu cầu mới cho thay đổi này.')
  }
  return row.entity_id
}

async function insertIdempotency(
  client: PoolClient,
  actorId: string,
  keyHash: string,
  fingerprint: string,
  entityId: string,
  action: 'created' | 'updated' | 'deleted',
): Promise<void> {
  await client.query(
    'insert into catalog.staff_idempotency ' +
      '(staff_id, key_hash, request_fingerprint, entity_type, entity_id, action) ' +
      "values ($1, $2, $3, 'source_media', $4, $5)",
    [actorId, keyHash, fingerprint, entityId, action],
  )
}

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex')
}

function notFound(): HttpError {
  return new HttpError(404, 'SOURCE_MEDIA_NOT_FOUND', 'Không tìm thấy media này. Hãy tải lại.')
}

function conflict(): HttpError {
  return new HttpError(
    409,
    'SOURCE_MEDIA_CONFLICT',
    'Media đã được người khác thay đổi. Hãy tải lại trước khi sửa.',
  )
}

function mapSourceMediaError(error: unknown): Error {
  if (error instanceof HttpError) return error
  if (error && typeof error === 'object' && 'code' in error) {
    const code = (error as { code?: unknown }).code
    if (code === '23505') {
      return new HttpError(409, 'SOURCE_MEDIA_SLOT_TAKEN', 'Vị trí media này đã được dùng.')
    }
    if (code === '23514' || code === '23503' || code === '22P02') {
      return new HttpError(400, 'SOURCE_MEDIA_INVALID', 'Kiểm tra lại các trường media đã nhập.')
    }
    if (code === '42501') {
      return new HttpError(
        503,
        'SOURCE_MEDIA_UNAVAILABLE',
        'Quản lý media chưa được kích hoạt trên cơ sở dữ liệu.',
      )
    }
  }
  return error instanceof Error ? error : new Error('Source media operation failed')
}
