import type { Pool } from '@cineverse/database'
import type { AdminPaymentAttempt, AdminPaymentAttemptStatus } from '@cineverse/contracts'

interface PaymentCursor {
  id: string
  createdAt: string
}

interface PaymentAttemptRow {
  id: string
  attempt_number: number
  amount: string
  currency: string
  status: AdminPaymentAttemptStatus
  created_at: Date
  updated_at: Date
  expires_at: Date | null
}

export async function listStaffPaymentAttempts(
  pool: Pool,
  filters: {
    status?: AdminPaymentAttemptStatus
    cursor?: PaymentCursor
    limit: number
  },
): Promise<AdminPaymentAttempt[]> {
  const result = await pool.query<PaymentAttemptRow>(
    `select id, attempt_number, amount::text as amount, currency::text as currency,
       status, created_at, updated_at, expires_at
     from payments.payment_attempts
     where ($1::text is null or status = $1)
       and ($2::timestamptz is null or (created_at, id) < ($2::timestamptz, $3::uuid))
     order by created_at desc, id desc limit $4`,
    [
      filters.status ?? null,
      filters.cursor?.createdAt ?? null,
      filters.cursor?.id ?? null,
      filters.limit,
    ],
  )
  return result.rows.map(toStaffPaymentAttempt)
}

export async function readStaffPaymentAttempt(
  pool: Pool,
  id: string,
): Promise<AdminPaymentAttempt | null> {
  const result = await pool.query<PaymentAttemptRow>(
    `select id, attempt_number, amount::text as amount, currency::text as currency,
       status, created_at, updated_at, expires_at
     from payments.payment_attempts where id = $1`,
    [id],
  )
  const row = result.rows[0]
  return row ? toStaffPaymentAttempt(row) : null
}

function toStaffPaymentAttempt(row: PaymentAttemptRow): AdminPaymentAttempt {
  return {
    id: row.id,
    attemptNumber: row.attempt_number,
    amount: row.amount,
    currency: row.currency.trim(),
    status: row.status,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
    expiresAt: row.expires_at?.toISOString() ?? null,
  }
}
