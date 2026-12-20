import { createHash } from 'node:crypto'
import type { Pool, PoolClient } from '@cineverse/database'
import { HttpError } from '@cineverse/http'

type ReservationState = 'reserved' | 'captured' | 'released'

interface ReservationRow {
  user_id: string
  order_id: string
  points: number
  status: ReservationState
  request_fingerprint: string
  reserve_idempotency_key: string
  capture_idempotency_key: string | null
  release_idempotency_key: string | null
}

export async function readAvailableStars(pool: Pool, userId: string): Promise<string> {
  const result = await pool.query<{ status: string; points: string }>(
    'select membership.status, coalesce(sum(ledger.points_delta), 0)::text as points ' +
      'from identity.membership_accounts membership ' +
      'left join identity.stars_ledger ledger on ledger.user_id = membership.user_id ' +
      'where membership.user_id = $1 group by membership.status',
    [userId],
  )
  const row = result.rows[0]
  if (!row) throw new HttpError(404, 'MEMBERSHIP_NOT_FOUND', 'The membership was not found.')
  if (row.status !== 'active') {
    throw new HttpError(409, 'MEMBERSHIP_INACTIVE', 'Stars are unavailable for this account.')
  }
  return row.points
}

export async function reserveStars(
  pool: Pool,
  input: { userId: string; orderId: string; points: number; idempotencyKey: string },
): Promise<{ status: ReservationState; points: number; availableStars: string; replay: boolean }> {
  const fingerprint = createHash('sha256')
    .update(JSON.stringify({ userId: input.userId, orderId: input.orderId, points: input.points }))
    .digest('hex')

  return inTransaction(pool, async (client) => {
    await lockActiveMembership(client, input.userId)
    const existing = await client.query<ReservationRow>(
      'select * from identity.stars_reservations where user_id = $1 and order_id = $2 for update',
      [input.userId, input.orderId],
    )
    if (existing.rows[0]) {
      const row = existing.rows[0]
      if (
        row.request_fingerprint !== fingerprint ||
        row.reserve_idempotency_key !== input.idempotencyKey ||
        row.status === 'released'
      ) {
        throw new HttpError(
          409,
          'STARS_OPERATION_CONFLICT',
          'The Stars operation cannot be replayed.',
        )
      }
      return {
        status: row.status,
        points: row.points,
        availableStars: await availableStars(client, input.userId),
        replay: true,
      }
    }

    const existingKey = await client.query<{ order_id: string }>(
      'select order_id from identity.stars_reservations where user_id = $1 and reserve_idempotency_key = $2',
      [input.userId, input.idempotencyKey],
    )
    if (existingKey.rows[0]) {
      throw new HttpError(
        409,
        'IDEMPOTENCY_KEY_REUSED',
        'Use a new key for a different Stars operation.',
      )
    }

    const balance = BigInt(await availableStars(client, input.userId))
    if (balance < BigInt(input.points)) {
      throw new HttpError(
        409,
        'STARS_INSUFFICIENT',
        'The account has insufficient available Stars.',
      )
    }
    await client.query(
      'insert into identity.stars_reservations ' +
        '(user_id, order_id, points, status, request_fingerprint, reserve_idempotency_key) ' +
        "values ($1, $2, $3, 'reserved', $4, $5)",
      [input.userId, input.orderId, input.points, fingerprint, input.idempotencyKey],
    )
    await client.query(
      'insert into identity.stars_ledger (user_id, entry_type, points_delta, operation_id, reason_code) ' +
        "values ($1, 'reserve', $2, $3, 'booking_reservation')",
      [input.userId, -input.points, input.orderId],
    )
    return {
      status: 'reserved',
      points: input.points,
      availableStars: (balance - BigInt(input.points)).toString(),
      replay: false,
    }
  })
}

/** Credits an order's Stars once. A retry returns the recorded credit. */
export async function earnStars(
  pool: Pool,
  input: { userId: string; orderId: string; points: number },
): Promise<{ points: number; replay: boolean }> {
  return inTransaction(pool, async (client) => {
    await lockActiveMembership(client, input.userId)
    const existing = await client.query<{ points_delta: number }>(
      'select points_delta from identity.stars_ledger ' +
        "where user_id = $1 and operation_id = $2 and entry_type = 'earn'",
      [input.userId, input.orderId],
    )
    const credited = existing.rows[0]?.points_delta
    if (credited !== undefined) {
      if (credited !== input.points) {
        throw new HttpError(
          409,
          'STARS_OPERATION_CONFLICT',
          'This order already earned a different Stars amount.',
        )
      }
      return { points: credited, replay: true }
    }
    await client.query(
      'insert into identity.stars_ledger (user_id, entry_type, points_delta, operation_id, reason_code) ' +
        "values ($1, 'earn', $2, $3, 'booking_earning')",
      [input.userId, input.points, input.orderId],
    )
    return { points: input.points, replay: false }
  })
}

export async function captureStars(
  pool: Pool,
  input: { userId: string; orderId: string; idempotencyKey: string },
): Promise<{ status: ReservationState; points: number; replay: boolean }> {
  return transitionStars(pool, input, 'captured')
}

export async function releaseStars(
  pool: Pool,
  input: { userId: string; orderId: string; idempotencyKey: string },
): Promise<{ status: ReservationState; points: number; replay: boolean }> {
  return transitionStars(pool, input, 'released')
}

async function transitionStars(
  pool: Pool,
  input: { userId: string; orderId: string; idempotencyKey: string },
  target: 'captured' | 'released',
): Promise<{ status: ReservationState; points: number; replay: boolean }> {
  return inTransaction(pool, async (client) => {
    await lockActiveMembership(client, input.userId)
    const selected = await client.query<ReservationRow>(
      'select * from identity.stars_reservations where user_id = $1 and order_id = $2 for update',
      [input.userId, input.orderId],
    )
    const row = selected.rows[0]
    if (!row)
      throw new HttpError(
        404,
        'STARS_RESERVATION_NOT_FOUND',
        'The Stars reservation was not found.',
      )

    const keyColumn = target === 'captured' ? 'capture_idempotency_key' : 'release_idempotency_key'
    const existingKey = row[keyColumn]
    if (row.status === target) {
      if (existingKey !== input.idempotencyKey) {
        throw new HttpError(409, 'IDEMPOTENCY_KEY_REUSED', 'Use the original Stars operation key.')
      }
      return { status: row.status, points: row.points, replay: true }
    }
    if (row.status !== 'reserved') {
      throw new HttpError(
        409,
        'STARS_OPERATION_CONFLICT',
        'The Stars reservation has already ended.',
      )
    }
    const reusedKey = await client.query<{ order_id: string }>(
      `select order_id from identity.stars_reservations ` +
        `where user_id = $1 and ${keyColumn} = $2 and order_id <> $3`,
      [input.userId, input.idempotencyKey, input.orderId],
    )
    if (reusedKey.rows[0]) {
      throw new HttpError(
        409,
        'IDEMPOTENCY_KEY_REUSED',
        'Use a new key for a different Stars operation.',
      )
    }

    const updated = await client.query(
      `update identity.stars_reservations set status = $3, ${keyColumn} = $4, updated_at = now() ` +
        'where user_id = $1 and order_id = $2',
      [input.userId, input.orderId, target, input.idempotencyKey],
    )
    if (updated.rowCount !== 1)
      throw new Error('Stars reservation disappeared inside its transaction')
    await client.query(
      'insert into identity.stars_ledger (user_id, entry_type, points_delta, operation_id, reason_code) ' +
        'values ($1, $2, $3, $4, $5)',
      [
        input.userId,
        target === 'captured' ? 'capture' : 'release',
        target === 'captured' ? 0 : row.points,
        input.orderId,
        target === 'captured' ? 'booking_capture' : 'booking_release',
      ],
    )
    return { status: target, points: row.points, replay: false }
  })
}

async function lockActiveMembership(client: PoolClient, userId: string): Promise<void> {
  const result = await client.query<{ status: string }>(
    'select status from identity.membership_accounts where user_id = $1 for update',
    [userId],
  )
  const membership = result.rows[0]
  if (!membership) throw new HttpError(404, 'MEMBERSHIP_NOT_FOUND', 'The membership was not found.')
  if (membership.status !== 'active') {
    throw new HttpError(409, 'MEMBERSHIP_INACTIVE', 'Stars are unavailable for this account.')
  }
}

async function availableStars(client: PoolClient, userId: string): Promise<string> {
  const result = await client.query<{ points: string }>(
    'select coalesce(sum(points_delta), 0)::text as points from identity.stars_ledger where user_id = $1',
    [userId],
  )
  return result.rows[0]!.points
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
