import { createHash } from 'node:crypto'
import type { Pool, PoolClient } from '@cineverse/database'
import { HttpError } from '@cineverse/http'
import type { CinemaSessionLayout } from './cinema-client.js'
import { releaseOrderStars, releasePromotionClaim } from './benefits.js'

interface HoldRow {
  id: string
  session_id: string
  owner_id: string
  layout_version: number
  status: 'active' | 'released' | 'expired' | 'confirmed'
  expires_at: Date
  created_at: Date
}

interface InventoryRow {
  seat_id: string
  group_id: string
  row_label: string
  column_number: number
  group_type: 'single' | 'vip' | 'couple' | 'triple'
  group_size: number
  state: 'available' | 'blocked' | 'held' | 'sold'
}

export interface HoldResult {
  hold: {
    id: string
    sessionId: string
    layoutVersion: number
    status: HoldRow['status']
    seatIds: string[]
    expiresAt: string
  }
  replay: boolean
}

export function holdFingerprint(sessionId: string, seatIds: string[]): string {
  return createHash('sha256')
    .update(JSON.stringify({ sessionId, seatIds: [...seatIds].sort() }))
    .digest('hex')
}

export async function existingHoldFingerprint(
  pool: Pool,
  ownerId: string,
  idempotencyKey: string,
): Promise<{ id: string; fingerprint: string } | null> {
  const result = await pool.query<{ id: string; request_fingerprint: string }>(
    'select id, request_fingerprint from booking.seat_holds where owner_id = $1 and idempotency_key = $2',
    [ownerId, idempotencyKey],
  )
  const row = result.rows[0]
  return row ? { id: row.id, fingerprint: row.request_fingerprint } : null
}

export async function readSessionSeats(
  pool: Pool,
  session: CinemaSessionLayout,
): Promise<Record<string, unknown>> {
  return inTransaction(pool, async (client) => {
    await lockSession(client, session.sessionId)
    await expireSessionHolds(client, session.sessionId)
    await synchronizeLayout(client, session)
    const ids = session.layout.groups.flatMap((group) => group.places)
    const inventory = await client.query<InventoryRow>(
      'select seat_id, group_id, row_label, column_number, group_type, group_size, state ' +
        'from booking.seat_inventory where session_id = $1 and layout_version = $2',
      [session.sessionId, session.layoutVersion],
    )
    const current = new Map(inventory.rows.map((row) => [row.seat_id, row]))
    const occupied = await activeSeatStates(client, session.sessionId, ids)

    return {
      sessionId: session.sessionId,
      sessionVersion: session.sessionVersion,
      layoutVersion: session.layoutVersion,
      groups: session.layout.groups.map((group) => {
        const places = group.places.map((seatId) => {
          const persisted = current.get(seatId)
          const status =
            group.status === 'blocked' || persisted?.state === 'blocked'
              ? 'blocked'
              : (occupied.get(seatId) ?? 'available')
          return { id: seatId, state: status }
        })
        const state = places.some((place) => place.state === 'blocked')
          ? 'blocked'
          : places.some((place) => place.state === 'sold')
            ? 'sold'
            : places.some((place) => place.state === 'held')
              ? 'held'
              : 'available'
        return {
          id: group.id,
          row: group.row,
          column: group.column,
          type: group.type,
          state,
          places,
        }
      }),
    }
  })
}

export async function createSeatHold(
  pool: Pool,
  ownerId: string,
  idempotencyKey: string,
  session: CinemaSessionLayout,
  requestedSeatIds: string[],
  ttlSeconds: number,
): Promise<HoldResult> {
  const seatIds = [...requestedSeatIds].sort()
  const fingerprint = holdFingerprint(session.sessionId, seatIds)

  try {
    return await inTransaction(pool, async (client) => {
      const lockKey = 'seat-hold:' + ownerId + ':' + idempotencyKey
      await client.query('select pg_advisory_xact_lock(hashtextextended($1, 0))', [lockKey])
      const prior = await client.query<HoldRow & { request_fingerprint: string }>(
        'select id, session_id, owner_id, layout_version, status, expires_at, created_at, request_fingerprint ' +
          'from booking.seat_holds where owner_id = $1 and idempotency_key = $2',
        [ownerId, idempotencyKey],
      )
      if (prior.rows[0]) {
        if (prior.rows[0].request_fingerprint !== fingerprint) {
          throw new HttpError(
            409,
            'IDEMPOTENCY_CONFLICT',
            'This idempotency key was used for a different seat hold.',
          )
        }
        await expireOneHold(client, prior.rows[0])
        return { hold: await holdResponse(client, prior.rows[0].id, ownerId), replay: true }
      }

      await lockSession(client, session.sessionId)
      await expireSessionHolds(client, session.sessionId)
      const inventory = await synchronizeLayout(client, session)
      validateWholeSeatGroups(session, seatIds, inventory)

      const selectedRows = await client.query<InventoryRow>(
        'select seat_id, group_id, row_label, column_number, group_type, group_size, state ' +
          'from booking.seat_inventory where session_id = $1 and layout_version = $2 ' +
          'and seat_id = any($3::text[]) order by seat_id for update',
        [session.sessionId, session.layoutVersion, seatIds],
      )
      if (selectedRows.rowCount !== seatIds.length) {
        throw new HttpError(409, 'SEAT_UNAVAILABLE', 'One or more selected seats are unavailable.')
      }
      if (selectedRows.rows.some((row) => row.state === 'blocked')) {
        throw new HttpError(409, 'SEAT_UNAVAILABLE', 'One or more selected seats are unavailable.')
      }

      const occupied = await activeSeatStates(client, session.sessionId, seatIds)
      if (occupied.size > 0) {
        throw new HttpError(409, 'SEAT_UNAVAILABLE', 'One or more selected seats are unavailable.')
      }

      const inserted = await client.query<HoldRow>(
        'insert into booking.seat_holds ' +
          '(session_id, owner_id, layout_version, idempotency_key, request_fingerprint, expires_at) ' +
          "values ($1, $2, $3, $4, $5, now() + ($6::int * interval '1 second')) " +
          'returning id, session_id, owner_id, layout_version, status, expires_at, created_at',
        [
          session.sessionId,
          ownerId,
          session.layoutVersion,
          idempotencyKey,
          fingerprint,
          ttlSeconds,
        ],
      )
      const hold = inserted.rows[0]!
      const held = await client.query(
        "update booking.seat_inventory set state = 'held', current_hold_id = $4, " +
          // Keep PostgreSQL microseconds; a JS Date round-trip truncates them and
          // violates the inventory trigger's exact match with the owning hold.
          'hold_expires_at = (select expires_at from booking.seat_holds where id = $4), updated_at = now() ' +
          'where session_id = $1 and layout_version = $2 and seat_id = any($3::text[]) ' +
          "and state = 'available' returning seat_id",
        [session.sessionId, session.layoutVersion, seatIds, hold.id],
      )
      if (held.rowCount !== seatIds.length) {
        throw new HttpError(409, 'SEAT_UNAVAILABLE', 'One or more selected seats are unavailable.')
      }
      await client.query(
        'insert into booking.hold_seats (hold_id, session_id, layout_version, seat_id) ' +
          'select $1, $2, $3, requested.seat_id from unnest($4::text[]) as requested(seat_id)',
        [hold.id, session.sessionId, session.layoutVersion, seatIds],
      )
      await insertOutboxEvents(client, [hold.id], 'seat_hold.created')
      return { hold: await holdResponse(client, hold.id, ownerId), replay: false }
    })
  } catch (error) {
    if (isUniqueConflict(error)) {
      throw new HttpError(409, 'SEAT_UNAVAILABLE', 'One or more selected seats are unavailable.')
    }
    throw error
  }
}

export async function readOwnedHold(
  pool: Pool,
  holdId: string,
  ownerId: string,
): Promise<HoldResult['hold'] | null> {
  return inTransaction(pool, async (client) => {
    const result = await client.query<HoldRow>(
      'select id, session_id, owner_id, layout_version, status, expires_at, created_at ' +
        'from booking.seat_holds where id = $1 and owner_id = $2 for update',
      [holdId, ownerId],
    )
    const hold = result.rows[0]
    if (!hold) return null
    await expireOneHold(client, hold)
    return holdResponse(client, hold.id, ownerId)
  })
}

export async function releaseOwnedHold(
  pool: Pool,
  holdId: string,
  ownerId: string,
): Promise<HoldResult['hold'] | null> {
  return inTransaction(pool, async (client) => {
    const result = await client.query<HoldRow>(
      'select id, session_id, owner_id, layout_version, status, expires_at, created_at ' +
        'from booking.seat_holds where id = $1 and owner_id = $2 for update',
      [holdId, ownerId],
    )
    const hold = result.rows[0]
    if (!hold) return null
    await expireOneHold(client, hold)

    if (hold.status === 'active' && hold.expires_at.getTime() > Date.now()) {
      const linkedOrder = await client.query<{
        id: string
        hold_id: string
        status: string
      }>('select id, hold_id, status from booking.orders where hold_id = $1 for update', [hold.id])
      if (
        linkedOrder.rows[0] &&
        !['awaiting_payment', 'cancelled', 'expired'].includes(linkedOrder.rows[0].status)
      ) {
        throw new HttpError(
          409,
          'HOLD_ORDER_CANNOT_RELEASE',
          'This seat hold is attached to an order that can no longer be released.',
        )
      }
      if (linkedOrder.rows[0]?.status === 'awaiting_payment') {
        const cancelled = await client.query<{ id: string; hold_id: string }>(
          "update booking.orders set status = 'cancelled', updated_at = now() " +
            'where id = $1 returning id, hold_id',
          [linkedOrder.rows[0].id],
        )
        await releasePromotionClaim(client, linkedOrder.rows[0].id)
        await releaseOrderStars(client, linkedOrder.rows[0].id)
        await insertOrderOutboxEvents(client, cancelled.rows, 'order.cancelled')
      }
      const released = await client.query(
        "update booking.seat_holds set status = 'released', updated_at = now() " +
          "where id = $1 and status = 'active' returning id",
        [hold.id],
      )
      if (released.rowCount) {
        await releaseInventoryForHold(client, hold.id)
        await insertHoldEvent(client, hold.id, 'seat_hold.released')
      }
    } else if (hold.status === 'confirmed') {
      throw new HttpError(
        409,
        'HOLD_ALREADY_CONFIRMED',
        'A confirmed seat hold cannot be released.',
      )
    }
    return holdResponse(client, hold.id, ownerId)
  })
}

export async function expireDueHolds(pool: Pool, limit = 100): Promise<number> {
  return inTransaction(pool, async (client) => expireDueBatch(client, limit))
}

async function expireSessionHolds(client: PoolClient, sessionId: string): Promise<void> {
  while ((await expireDueBatch(client, 100, sessionId)) === 100) {
    // Drain the bounded batch while the session advisory lock serializes hold writes.
  }
}

async function expireDueBatch(
  client: PoolClient,
  limit: number,
  sessionId?: string,
): Promise<number> {
  const expired = await client.query<Pick<HoldRow, 'id'>>(
    'with due as (' +
      "select id from booking.seat_holds where status = 'active' and expires_at <= clock_timestamp() " +
      'and ($2::uuid is null or session_id = $2) ' +
      'order by expires_at, id for update skip locked limit $1' +
      ") update booking.seat_holds hold set status = 'expired', updated_at = now() " +
      'from due where hold.id = due.id returning hold.id',
    [limit, sessionId ?? null],
  )
  if (!expired.rowCount) return 0
  const holdIds = expired.rows.map((row) => row.id)
  await client.query(
    "update booking.seat_inventory set state = 'available', current_hold_id = null, " +
      'hold_expires_at = null, updated_at = now() ' +
      "where state = 'held' and current_hold_id = any($1::uuid[])",
    [holdIds],
  )
  await expirePendingOrders(client, holdIds)
  await insertOutboxEvents(client, holdIds, 'seat_hold.expired')
  return expired.rowCount ?? 0
}

async function expireOneHold(client: PoolClient, hold: HoldRow): Promise<void> {
  if (hold.status !== 'active') return
  const due = await client.query<{ is_expired: boolean }>(
    'select expires_at <= clock_timestamp() as is_expired from booking.seat_holds where id = $1',
    [hold.id],
  )
  if (!due.rows[0]?.is_expired) return
  const expired = await client.query(
    "update booking.seat_holds set status = 'expired', updated_at = now() " +
      "where id = $1 and status = 'active' and expires_at <= clock_timestamp() returning id",
    [hold.id],
  )
  if (expired.rowCount) {
    hold.status = 'expired'
    await releaseInventoryForHold(client, hold.id)
    await expirePendingOrders(client, [hold.id])
    await insertHoldEvent(client, hold.id, 'seat_hold.expired')
  }
}

async function releaseInventoryForHold(client: PoolClient, holdId: string): Promise<void> {
  await client.query(
    "update booking.seat_inventory set state = 'available', current_hold_id = null, " +
      'hold_expires_at = null, updated_at = now() ' +
      "where current_hold_id = $1 and state = 'held'",
    [holdId],
  )
}

async function insertHoldEvent(
  client: PoolClient,
  holdId: string,
  eventType: 'seat_hold.created' | 'seat_hold.released' | 'seat_hold.expired',
): Promise<void> {
  await insertOutboxEvents(client, [holdId], eventType)
}

async function expirePendingOrders(client: PoolClient, holdIds: string[]): Promise<void> {
  if (!holdIds.length) return
  const expired = await client.query<{ id: string; hold_id: string }>(
    "update booking.orders set status = 'expired', updated_at = now() " +
      "where hold_id = any($1::uuid[]) and status = 'awaiting_payment' " +
      'returning id, hold_id',
    [holdIds],
  )
  for (const order of expired.rows) {
    await releasePromotionClaim(client, order.id)
    await releaseOrderStars(client, order.id)
  }
  await insertOrderOutboxEvents(client, expired.rows, 'order.expired')
}

async function insertOrderOutboxEvents(
  client: PoolClient,
  orders: Array<{ id: string; hold_id: string }>,
  eventType: 'order.created' | 'order.cancelled' | 'order.expired',
): Promise<void> {
  if (!orders.length) return
  await client.query(
    'insert into booking.hold_events_outbox (aggregate_id, event_type, payload) ' +
      "select order_row.hold_id, $2, jsonb_build_object('orderId', order_row.id, " +
      "'holdId', order_row.hold_id, 'totalAmount', order_row.total_amount, " +
      "'currency', order_row.currency) from booking.orders order_row " +
      'where order_row.id = any($1::uuid[])',
    [orders.map((order) => order.id), eventType],
  )
}

async function insertOutboxEvents(
  client: PoolClient,
  holdIds: string[],
  eventType: 'seat_hold.created' | 'seat_hold.released' | 'seat_hold.expired',
): Promise<void> {
  if (!holdIds.length) return
  await client.query(
    'insert into booking.hold_events_outbox (aggregate_id, event_type, payload) ' +
      "select hold.id, $2, jsonb_build_object('holdId', hold.id, 'sessionId', hold.session_id, " +
      "'seatIds', coalesce((select jsonb_agg(link.seat_id order by link.seat_id) " +
      "from booking.hold_seats link where link.hold_id = hold.id), '[]'::jsonb)) " +
      'from booking.seat_holds hold where hold.id = any($1::uuid[])',
    [holdIds, eventType],
  )
}

async function holdResponse(
  client: PoolClient,
  holdId: string,
  ownerId: string,
): Promise<HoldResult['hold']> {
  const result = await client.query<HoldRow>(
    'select id, session_id, owner_id, layout_version, status, expires_at, created_at ' +
      'from booking.seat_holds where id = $1 and owner_id = $2',
    [holdId, ownerId],
  )
  const hold = result.rows[0]
  if (!hold) throw new Error('Seat hold disappeared inside its transaction')
  const seats = await client.query<{ seat_id: string }>(
    'select seat_id from booking.hold_seats where hold_id = $1 order by seat_id',
    [holdId],
  )
  return {
    id: hold.id,
    sessionId: hold.session_id,
    layoutVersion: hold.layout_version,
    status: hold.status,
    seatIds: seats.rows.map((row) => row.seat_id),
    expiresAt: hold.expires_at.toISOString(),
  }
}

async function activeSeatStates(
  client: PoolClient,
  sessionId: string,
  seatIds: string[],
): Promise<Map<string, 'held' | 'sold'>> {
  if (!seatIds.length) return new Map()
  const result = await client.query<{ seat_id: string; state: 'held' | 'sold' }>(
    'select seat_id, state from booking.seat_inventory ' +
      "where session_id = $1 and seat_id = any($2::text[]) and state in ('held', 'sold') for update",
    [sessionId, seatIds],
  )
  return new Map(result.rows.map((row) => [row.seat_id, row.state]))
}

async function synchronizeLayout(
  client: PoolClient,
  session: CinemaSessionLayout,
): Promise<Map<string, InventoryRow>> {
  const seats = session.layout.groups.flatMap((group) =>
    group.places.map((seatId) => ({
      seatId,
      groupId: group.id,
      row: group.row,
      column: group.column,
      type: group.type,
      size: group.places.length,
      state: group.status === 'blocked' ? 'blocked' : 'available',
    })),
  )
  await client.query(
    'insert into booking.seat_inventory ' +
      '(session_id, layout_version, seat_id, group_id, row_label, column_number, group_type, group_size, state) ' +
      'select $1, $2, source.seat_id, source.group_id, source.row_label, source.column_number, ' +
      'source.group_type, source.group_size, source.state from unnest(' +
      '$3::text[], $4::text[], $5::text[], $6::smallint[], $7::text[], $8::smallint[], $9::text[]' +
      ') as source(seat_id, group_id, row_label, column_number, group_type, group_size, state) ' +
      'on conflict (session_id, layout_version, seat_id) do nothing',
    [
      session.sessionId,
      session.layoutVersion,
      seats.map((seat) => seat.seatId),
      seats.map((seat) => seat.groupId),
      seats.map((seat) => seat.row),
      seats.map((seat) => seat.column),
      seats.map((seat) => seat.type),
      seats.map((seat) => seat.size),
      seats.map((seat) => seat.state),
    ],
  )
  const persisted = await client.query<InventoryRow>(
    'select seat_id, group_id, row_label, column_number, group_type, group_size, state ' +
      'from booking.seat_inventory where session_id = $1 and layout_version = $2',
    [session.sessionId, session.layoutVersion],
  )
  if (persisted.rowCount !== seats.length) {
    throw new HttpError(
      409,
      'LAYOUT_VERSION_MISMATCH',
      'The published seat layout changed unexpectedly.',
    )
  }
  const byId = new Map(persisted.rows.map((row) => [row.seat_id, row]))
  for (const seat of seats) {
    const row = byId.get(seat.seatId)
    if (
      !row ||
      row.group_id !== seat.groupId ||
      row.row_label !== seat.row ||
      Number(row.column_number) !== seat.column ||
      row.group_type !== seat.type ||
      Number(row.group_size) !== seat.size
    ) {
      throw new HttpError(
        409,
        'LAYOUT_VERSION_MISMATCH',
        'The published seat layout changed unexpectedly.',
      )
    }
  }
  return byId
}

function validateWholeSeatGroups(
  session: CinemaSessionLayout,
  requestedSeatIds: string[],
  inventory: Map<string, InventoryRow>,
): void {
  const requested = new Set(requestedSeatIds)
  const groups = new Map(session.layout.groups.flatMap((group) => [[group.id, group] as const]))
  if (requested.size !== requestedSeatIds.length) {
    throw new HttpError(400, 'SEAT_SELECTION_INVALID', 'Seat IDs must be unique.')
  }
  if (requestedSeatIds.some((seatId) => !inventory.has(seatId))) {
    throw new HttpError(409, 'SEAT_UNAVAILABLE', 'One or more selected seats are unavailable.')
  }
  for (const seatId of requestedSeatIds) {
    const seat = inventory.get(seatId)!
    const group = groups.get(seat.group_id)
    if (!group || group.status === 'blocked') {
      throw new HttpError(409, 'SEAT_UNAVAILABLE', 'One or more selected seats are unavailable.')
    }
    if (group.places.some((placeId) => !requested.has(placeId))) {
      throw new HttpError(
        409,
        'SEAT_GROUP_INCOMPLETE',
        'Select every place in a grouped seat together.',
      )
    }
  }
}

async function lockSession(client: PoolClient, sessionId: string): Promise<void> {
  await client.query('select pg_advisory_xact_lock(hashtextextended($1, 1))', [sessionId])
}

async function inTransaction<T>(
  pool: Pool,
  operation: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await pool.connect()
  try {
    await client.query('begin')
    const value = await operation(client)
    await client.query('commit')
    return value
  } catch (error) {
    await client.query('rollback')
    throw error
  } finally {
    client.release()
  }
}

function isUniqueConflict(error: unknown): boolean {
  return Boolean(
    error &&
    typeof error === 'object' &&
    'code' in error &&
    (error as { code?: unknown }).code === '23505',
  )
}
