import { createHash } from 'node:crypto'
import { withStaffCommand, type Pool, type PoolClient } from '@cineverse/database'
import type { AdminCinemaEntity, AdminCinemaStatus, AdminCinemaWorkflowAction } from '@cineverse/contracts'
import { HttpError } from '@cineverse/http'
import type { CinemaStaffPermission } from './auth.js'

export interface CinemaStaffCommandInput {
  actorId: string
  requestId: string
  idempotencyKey: string
  permission: CinemaStaffPermission
  operation: string
  fingerprint: unknown
  reasonCode?: string
}

export interface CinemaStaffCommandResult {
  replay: boolean
  entityType: AdminCinemaEntity
  entityId: string
}

/**
 * Runs one audited, idempotent staff command. The command returns the entity it created or
 * changed; a replay of the same key and payload returns that entity without re-running it.
 */
export async function runCinemaStaffCommand(
  pool: Pool,
  input: CinemaStaffCommandInput,
  command: (client: PoolClient) => Promise<{ entityType: AdminCinemaEntity; entityId: string }>,
): Promise<CinemaStaffCommandResult> {
  const keyHash = sha256(input.idempotencyKey)
  const fingerprint = sha256(JSON.stringify({ op: input.operation, body: input.fingerprint }))
  try {
    return await withStaffCommand(
      pool,
      {
        actorId: input.actorId,
        requestId: input.requestId,
        permission: input.permission,
        ...(input.reasonCode ? { reasonCode: input.reasonCode } : {}),
      },
      async (client) => {
        await client.query('select pg_advisory_xact_lock(hashtextextended($1, 0))', [
          `cinema-staff:${input.actorId}:${keyHash}`,
        ])
        const previous = await client.query<{
          request_fingerprint: string
          entity_type: AdminCinemaEntity
          entity_id: string
        }>(
          `select request_fingerprint, entity_type, entity_id from cinema.staff_idempotency
           where staff_id = $1 and key_hash = $2`,
          [input.actorId, keyHash],
        )
        const row = previous.rows[0]
        if (row) {
          if (row.request_fingerprint !== fingerprint) {
            throw new HttpError(
              409,
              'IDEMPOTENCY_KEY_REUSED',
              'Khóa yêu cầu đã được dùng cho một thay đổi khác. Hãy thử lại.',
            )
          }
          return { replay: true, entityType: row.entity_type, entityId: row.entity_id }
        }
        const result = await command(client)
        await client.query(
          `insert into cinema.staff_idempotency
             (staff_id, key_hash, request_fingerprint, entity_type, entity_id, operation)
           values ($1, $2, $3, $4, $5, $6)`,
          [input.actorId, keyHash, fingerprint, result.entityType, result.entityId, input.operation],
        )
        return { replay: false, ...result }
      },
    )
  } catch (error) {
    throw mapCinemaMutationError(error)
  }
}

/** Translates database errors raised by constraints and lifecycle triggers into API errors. */
export function mapCinemaMutationError(error: unknown): unknown {
  if (error instanceof HttpError) return error
  if (!error || typeof error !== 'object' || !('code' in error)) return error
  const code = String((error as { code: unknown }).code)
  const message = 'message' in error ? String((error as { message: unknown }).message) : ''
  if (code === '23505') {
    return new HttpError(409, 'CINEMA_DUPLICATE', 'Mã/slug này đã tồn tại. Hãy chọn giá trị khác.')
  }
  if (code === '23503') {
    return new HttpError(
      409,
      'CINEMA_REFERENCED',
      'Bản ghi đang được tham chiếu hoặc tham chiếu không hợp lệ nên không thể thay đổi.',
    )
  }
  if (code === '23514' || code === '23502' || code === '22P02' || code === '22007' || code === '22008') {
    return new HttpError(400, 'CINEMA_VALIDATION', 'Dữ liệu không hợp lệ. Kiểm tra lại các trường.')
  }
  if (code === 'P0001') {
    return new HttpError(409, 'CINEMA_RULE_VIOLATION', message.slice(0, 280) || 'Cinema rule violation.')
  }
  if (code === '42501') {
    return new HttpError(403, 'CINEMA_WRITE_FORBIDDEN', 'Dịch vụ rạp chưa được cấp quyền ghi dữ liệu này.')
  }
  return error
}

export const cinemaTables: Record<AdminCinemaEntity, string> = {
  cities: 'cinema.cities',
  venues: 'cinema.venues',
  auditoriums: 'cinema.auditoriums',
  auditorium_layouts: 'cinema.auditorium_layouts',
  sessions: 'cinema.sessions',
  ticket_classes: 'cinema.ticket_classes',
  pricing_rules: 'cinema.pricing_rules',
}

export interface LockedRecord {
  status: AdminCinemaStatus
  published_at: Date | null
}

/** Locks one record and enforces the optimistic `expectedUpdatedAt` check. */
export async function lockRecord(
  client: PoolClient,
  entity: AdminCinemaEntity,
  id: string,
  expectedUpdatedAt: string,
): Promise<LockedRecord> {
  const table = cinemaTables[entity]
  const result = await client.query<LockedRecord & { matches: boolean }>(
    `select status, published_at,
       date_trunc('milliseconds', updated_at) = date_trunc('milliseconds', $2::timestamptz) as matches
     from ${table} where id = $1 for update`,
    [id, expectedUpdatedAt],
  )
  const row = result.rows[0]
  if (!row) throw new HttpError(404, 'CINEMA_RECORD_NOT_FOUND', 'Không tìm thấy bản ghi.')
  if (!row.matches) {
    throw new HttpError(
      409,
      'CINEMA_STALE_RECORD',
      'Bản ghi đã được người khác thay đổi. Tải lại rồi thử lại.',
    )
  }
  return row
}

export function assertEditable(record: LockedRecord, allowPublished = false): void {
  if (record.status === 'archived') {
    throw new HttpError(409, 'CINEMA_RECORD_ARCHIVED', 'Bản ghi đã lưu trữ không thể chỉnh sửa.')
  }
  if (record.status === 'in_review') {
    throw new HttpError(
      409,
      'CINEMA_RECORD_IN_REVIEW',
      'Bản ghi đang chờ duyệt. Trả về nháp trước khi chỉnh sửa.',
    )
  }
  if (record.status === 'published' && !allowPublished) {
    throw new HttpError(
      409,
      'CINEMA_RECORD_PUBLISHED',
      'Bản ghi đã xuất bản không thể chỉnh sửa; hãy tạo phiên bản mới hoặc lưu trữ.',
    )
  }
}

/** Applies a workflow command through the valid trigger transitions. Returns the final status. */
export async function applyWorkflow(
  client: PoolClient,
  entity: AdminCinemaEntity,
  id: string,
  current: AdminCinemaStatus,
  action: AdminCinemaWorkflowAction,
  sourceReference: string,
): Promise<AdminCinemaStatus> {
  const steps = workflowSteps(current, action)
  if (!steps) {
    throw new HttpError(
      409,
      'CINEMA_TRANSITION_INVALID',
      'Không thể thực hiện thao tác này ở trạng thái hiện tại.',
    )
  }
  const table = cinemaTables[entity]
  for (const target of steps) {
    if (target === 'published') {
      await client.query(
        `update ${table}
           set status = 'published',
               published_at = coalesce(published_at, clock_timestamp()),
               source_owner = coalesce(source_owner, 'cineverse-admin'),
               source_reference = coalesce(source_reference, $2),
               updated_at = clock_timestamp()
         where id = $1`,
        [id, sourceReference],
      )
    } else {
      await client.query(
        `update ${table} set status = $2, updated_at = clock_timestamp() where id = $1`,
        [id, target],
      )
    }
  }
  return steps.at(-1)!
}

function workflowSteps(
  current: AdminCinemaStatus,
  action: AdminCinemaWorkflowAction,
): AdminCinemaStatus[] | null {
  switch (action) {
    case 'submit':
      return current === 'draft' || current === 'changes_requested' ? ['in_review'] : null
    case 'request_changes':
      return current === 'in_review' ? ['changes_requested'] : null
    case 'return_to_draft':
      return current === 'in_review' || current === 'changes_requested' ? ['draft'] : null
    case 'publish':
      if (current === 'in_review') return ['published']
      if (current === 'draft') return ['in_review', 'published']
      if (current === 'changes_requested') return ['in_review', 'published']
      return null
    case 'archive':
      return current === 'published' ? ['archived'] : null
  }
}

/** Deletes a never-published draft; foreign keys still block anything referenced. */
export async function deleteDraft(
  client: PoolClient,
  entity: AdminCinemaEntity,
  id: string,
  record: LockedRecord,
): Promise<void> {
  if (record.status !== 'draft' || record.published_at) {
    throw new HttpError(
      409,
      'CINEMA_DELETE_NOT_ALLOWED',
      'Chỉ có thể xóa bản nháp chưa từng xuất bản. Hãy lưu trữ bản ghi thay vì xóa.',
    )
  }
  await client.query(`delete from ${cinemaTables[entity]} where id = $1`, [id])
}

export function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex')
}
