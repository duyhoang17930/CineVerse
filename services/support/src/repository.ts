import { createHash, createHmac } from 'node:crypto'
import type { Pool, PoolClient } from '@cineverse/database'
import { HttpError } from '@cineverse/http'
import type { SupportConfig } from './config.js'

export interface CaseSubmission {
  name: string
  email: string
  phone?: string
  message: string
}

export interface SupportCase {
  id: string
  name: string
  email: string
  phone: string | null
  message: string
  status: 'new' | 'in_progress' | 'resolved' | 'spam'
  consentVersion: string
  consentedAt: string
  retentionUntil: string
  createdAt: string
  updatedAt: string
}

interface CaseRow {
  id: string
  submitter_name: string
  submitter_email: string
  submitter_phone: string | null
  message: string
  status: SupportCase['status']
  consent_version: string
  consented_at: Date
  purge_after: Date
  created_at: Date
  updated_at: Date
}

export async function submitSupportCase(
  pool: Pool,
  config: SupportConfig,
  input: CaseSubmission,
  idempotencyKey: string,
): Promise<{ reference: string; replay: boolean }> {
  if (!config.consentVersion) {
    throw new HttpError(503, 'SUPPORT_CONSENT_UNAVAILABLE', 'Feedback is temporarily unavailable.')
  }
  const email = input.email.trim().toLowerCase()
  const emailHash = createHmac('sha256', config.dataHashSecret).update(email).digest('hex')
  const idempotencyHash = createHash('sha256').update(idempotencyKey).digest('hex')
  const fingerprint = createHash('sha256')
    .update(
      JSON.stringify({
        name: input.name,
        email,
        phone: input.phone ?? null,
        message: input.message,
        consentVersion: config.consentVersion,
      }),
    )
    .digest('hex')

  return inTransaction(pool, async (client) => {
    await client.query('select pg_advisory_xact_lock(hashtextextended($1, 0))', [
      emailHash + ':' + idempotencyHash,
    ])
    const existing = await client.query<{ id: string; request_fingerprint: string }>(
      'select id, request_fingerprint from support.cases where email_hash = $1 and idempotency_key_hash = $2',
      [emailHash, idempotencyHash],
    )
    if (existing.rows[0]) {
      if (existing.rows[0].request_fingerprint !== fingerprint) {
        throw new HttpError(
          409,
          'IDEMPOTENCY_CONFLICT',
          'This retry key was used for different feedback.',
        )
      }
      return { reference: existing.rows[0].id, replay: true }
    }

    const allowed = await client.query(
      'insert into support.submission_windows (email_hash, last_submitted_at) ' +
        'values ($1, clock_timestamp()) on conflict (email_hash) do update ' +
        'set last_submitted_at = excluded.last_submitted_at ' +
        "where support.submission_windows.last_submitted_at <= clock_timestamp() - interval '60 seconds' " +
        'returning email_hash',
      [emailHash],
    )
    if (!allowed.rowCount) {
      throw new HttpError(
        429,
        'SUBMISSION_RATE_LIMITED',
        'Please wait before sending another message.',
      )
    }

    const inserted = await client.query<{ id: string; consented_at: Date }>(
      'insert into support.cases ' +
        '(email_hash, idempotency_key_hash, request_fingerprint, submitter_name, submitter_email, ' +
        'submitter_phone, message, consent_version, purge_after) ' +
        "values ($1, $2, $3, $4, $5, $6, $7, $8, clock_timestamp() + ($9 * interval '1 day')) " +
        'returning id, consented_at',
      [
        emailHash,
        idempotencyHash,
        fingerprint,
        input.name,
        email,
        input.phone ?? null,
        input.message,
        config.consentVersion,
        config.retentionDays,
      ],
    )
    const supportCase = inserted.rows[0]!
    await client.query(
      'insert into support.consent_events (case_id, consent_version, request_fingerprint, accepted) ' +
        'values ($1, $2, $3, true)',
      [supportCase.id, config.consentVersion, fingerprint],
    )
    await client.query(
      "insert into support.case_audit (case_id, actor_type, action, next_status) values ($1, 'submitter', 'submitted', 'new')",
      [supportCase.id],
    )
    return { reference: supportCase.id, replay: false }
  })
}

export async function listSupportCases(
  pool: Pool,
  options: { status?: SupportCase['status']; cursor?: string; reference?: string; limit: number },
  staffId: string,
): Promise<SupportCase[]> {
  return inTransaction(pool, async (client) => {
    const result = await client.query<CaseRow>(
      'select id, submitter_name, submitter_email, submitter_phone, message, status, consent_version, ' +
        'consented_at, purge_after, created_at, updated_at from support.cases ' +
        'where ($1::text is null or status = $1) and ($2::uuid is null or id < $2) ' +
        'and ($3::uuid is null or id = $3) order by id desc limit $4',
      [options.status ?? null, options.cursor ?? null, options.reference ?? null, options.limit],
    )
    for (const row of result.rows) {
      await client.query(
        "insert into support.case_audit (case_id, actor_type, actor_id, action) values ($1, 'staff', $2, 'staff_viewed')",
        [row.id, staffId],
      )
    }
    return result.rows.map(toSupportCase)
  })
}

export async function readSupportCase(pool: Pool, caseId: string, staffId: string) {
  return inTransaction(pool, async (client) => {
    const selected = await client.query<CaseRow>(
      'select id, submitter_name, submitter_email, submitter_phone, message, status, consent_version, ' +
        'consented_at, purge_after, created_at, updated_at from support.cases where id = $1',
      [caseId],
    )
    const row = selected.rows[0]
    if (!row) return null
    await client.query(
      "insert into support.case_audit (case_id, actor_type, actor_id, action) values ($1, 'staff', $2, 'staff_viewed')",
      [caseId, staffId],
    )
    const [notes, audit] = await Promise.all([
      client.query<{ staff_id: string; note: string; created_at: Date }>(
        'select staff_id, note, created_at from support.staff_notes where case_id = $1 order by created_at',
        [caseId],
      ),
      client.query<{
        actor_type: string
        actor_id: string | null
        action: string
        previous_status: string | null
        next_status: string | null
        created_at: Date
      }>(
        'select actor_type, actor_id, action, previous_status, next_status, created_at ' +
          'from support.case_audit where case_id = $1 order by created_at',
        [caseId],
      ),
    ])
    return {
      ...toSupportCase(row),
      notes: notes.rows.map((note) => ({
        staffId: note.staff_id,
        note: note.note,
        createdAt: note.created_at.toISOString(),
      })),
      audit: audit.rows.map((event) => ({
        actorType: event.actor_type,
        actorId: event.actor_id,
        action: event.action,
        previousStatus: event.previous_status,
        nextStatus: event.next_status,
        createdAt: event.created_at.toISOString(),
      })),
    }
  })
}

export async function changeSupportCaseStatus(
  pool: Pool,
  caseId: string,
  staffId: string,
  status: SupportCase['status'],
): Promise<SupportCase | null> {
  return inTransaction(pool, async (client) => {
    const selected = await client.query<{ status: SupportCase['status'] }>(
      'select status from support.cases where id = $1 for update',
      [caseId],
    )
    const previousStatus = selected.rows[0]?.status
    if (!previousStatus) return null
    if (previousStatus !== status) {
      const allowedTransitions: Record<SupportCase['status'], SupportCase['status'][]> = {
        new: ['in_progress', 'resolved', 'spam'],
        in_progress: ['resolved', 'spam'],
        resolved: ['in_progress'],
        spam: [],
      }
      if (!allowedTransitions[previousStatus].includes(status)) {
        throw new HttpError(409, 'CASE_TRANSITION_INVALID', 'The case cannot move to that status.')
      }
      await client.query('update support.cases set status = $2, updated_at = now() where id = $1', [
        caseId,
        status,
      ])
      await client.query(
        'insert into support.case_audit (case_id, actor_type, actor_id, action, previous_status, next_status) ' +
          "values ($1, 'staff', $2, 'status_changed', $3, $4)",
        [caseId, staffId, previousStatus, status],
      )
    }
    const result = await client.query<CaseRow>(
      'select id, submitter_name, submitter_email, submitter_phone, message, status, consent_version, ' +
        'consented_at, purge_after, created_at, updated_at from support.cases where id = $1',
      [caseId],
    )
    return result.rows[0] ? toSupportCase(result.rows[0]) : null
  })
}

export async function addSupportCaseNote(
  pool: Pool,
  caseId: string,
  staffId: string,
  note: string,
  idempotencyKey: string,
  hashSecret: string,
): Promise<'added' | 'replayed' | null> {
  const idempotencyHash = createHmac('sha256', hashSecret)
    .update('support-staff-note-key:v1:' + idempotencyKey)
    .digest('hex')
  const requestFingerprint = createHmac('sha256', hashSecret)
    .update(JSON.stringify({ caseId, note }))
    .digest('hex')

  return inTransaction(pool, async (client) => {
    // Notes are append-only. The unique key and INSERT ... ON CONFLICT below
    // serialize retries without requiring UPDATE privileges on the note table.
    const prior = await client.query<{ case_id: string; request_fingerprint: string }>(
      'select case_id, request_fingerprint from support.staff_notes ' +
        'where staff_id = $1 and idempotency_key_hash = $2',
      [staffId, idempotencyHash],
    )
    if (prior.rows[0]) {
      if (prior.rows[0].case_id !== caseId || prior.rows[0].request_fingerprint !== requestFingerprint) {
        throw new HttpError(409, 'IDEMPOTENCY_KEY_REUSED', 'Use a new request key for different note content.')
      }
      return 'replayed'
    }

    const existing = await client.query<{ id: string }>(
      'select id from support.cases where id = $1 for update',
      [caseId],
    )
    if (!existing.rowCount) return null
    const inserted = await client.query<{ id: string }>(
      'insert into support.staff_notes ' +
        '(case_id, staff_id, note, idempotency_key_hash, request_fingerprint) ' +
        'values ($1, $2, $3, $4, $5) ' +
        'on conflict (staff_id, idempotency_key_hash) where idempotency_key_hash is not null ' +
        'do nothing returning id',
      [caseId, staffId, note, idempotencyHash, requestFingerprint],
    )
    if (!inserted.rows[0]) {
      const collision = await client.query<{ case_id: string; request_fingerprint: string }>(
        'select case_id, request_fingerprint from support.staff_notes ' +
          'where staff_id = $1 and idempotency_key_hash = $2',
        [staffId, idempotencyHash],
      )
      if (
        collision.rows[0]?.case_id !== caseId ||
        collision.rows[0]?.request_fingerprint !== requestFingerprint
      ) {
        throw new HttpError(409, 'IDEMPOTENCY_KEY_REUSED', 'Use a new request key for different note content.')
      }
      return 'replayed'
    }
    await client.query(
      "insert into support.case_audit (case_id, actor_type, actor_id, action) values ($1, 'staff', $2, 'note_added')",
      [caseId, staffId],
    )
    return 'added'
  })
}

export async function purgeExpiredSupportCases(pool: Pool, limit = 100): Promise<number> {
  return inTransaction(pool, async (client) => {
    const due = await client.query<{ id: string }>(
      "select id from support.cases where status in ('resolved', 'spam') and purge_after <= clock_timestamp() " +
        'order by purge_after for update skip locked limit $1',
      [limit],
    )
    for (const row of due.rows) {
      await client.query(
        'insert into support.case_audit (case_id, actor_type, action, previous_status) ' +
          "select id, 'system', 'retention_purged', status from support.cases where id = $1",
        [row.id],
      )
      await client.query('delete from support.cases where id = $1', [row.id])
    }
    await client.query(
      "delete from support.submission_windows where last_submitted_at < clock_timestamp() - interval '30 days'",
    )
    return due.rowCount ?? 0
  })
}

function toSupportCase(row: CaseRow): SupportCase {
  return {
    id: row.id,
    name: row.submitter_name,
    email: row.submitter_email,
    phone: row.submitter_phone,
    message: row.message,
    status: row.status,
    consentVersion: row.consent_version,
    consentedAt: row.consented_at.toISOString(),
    retentionUntil: row.purge_after.toISOString(),
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  }
}

async function inTransaction<T>(
  pool: Pool,
  operation: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await pool.connect()
  try {
    await client.query('begin')
    const result = await operation(client)
    await client.query('commit')
    return result
  } catch (error) {
    await client.query('rollback')
    throw error
  } finally {
    client.release()
  }
}
