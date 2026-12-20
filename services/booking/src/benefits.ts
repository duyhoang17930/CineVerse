import { createHash } from 'node:crypto'
import type { Pool, PoolClient } from '@cineverse/database'
import { HttpError } from '@cineverse/http'

export interface PromotionPrice {
  id: string
  version: number
  label: string
  locale: string
  currency: string
  discount_type: 'fixed' | 'basis_points'
  discount_value: string
  maximum_discount: string
  minimum_ticket_subtotal: string
  maximum_redemptions: number
  maximum_per_member: number
  reservation_count: number
  redemption_count: number
  member_claim_count: number
}

export async function publishedPromotionByCode(
  pool: Pool,
  code: string,
  locale: string,
  currency: string,
  ownerId: string,
): Promise<PromotionPrice> {
  const codeHash = createHash('sha256').update(code.trim().toUpperCase()).digest('hex')
  const result = await pool.query<PromotionPrice>(
    'select id, version, label, locale, currency::text as currency, discount_type, ' +
      'discount_value::text as discount_value, maximum_discount::text as maximum_discount, ' +
      'minimum_ticket_subtotal::text as minimum_ticket_subtotal, maximum_redemptions, maximum_per_member, ' +
      'reservation_count, redemption_count, ' +
      '(select count(*)::integer from booking.promotion_claims claim ' +
      "where claim.campaign_id = campaign.id and claim.owner_id = $4 and claim.status in ('reserved', 'captured')) " +
      'as member_claim_count ' +
      'from booking.promotion_campaigns campaign where code_hash = $1 and locale = $2 and currency = $3 ' +
      "and status = 'published' and valid_from <= clock_timestamp() " +
      'and (valid_until is null or valid_until > clock_timestamp()) order by version desc',
    [codeHash, locale, currency, ownerId],
  )
  if (!result.rows.length) {
    throw new HttpError(
      409,
      'PROMOTION_UNAVAILABLE',
      'This promotion is not available for checkout.',
    )
  }
  if (result.rows.length !== 1) {
    throw new HttpError(
      409,
      'PROMOTION_UNAVAILABLE',
      'This promotion is not available for checkout.',
    )
  }
  const campaign = result.rows[0]!
  if (
    campaign.reservation_count + campaign.redemption_count >= campaign.maximum_redemptions ||
    campaign.member_claim_count >= campaign.maximum_per_member
  ) {
    throw new HttpError(
      409,
      'PROMOTION_UNAVAILABLE',
      'This promotion is not available for checkout.',
    )
  }
  return campaign
}

export function promotionDiscountAmount(campaign: PromotionPrice, ticketSubtotal: bigint): bigint {
  const minimum = BigInt(campaign.minimum_ticket_subtotal)
  const maximum = BigInt(campaign.maximum_discount)
  const configured = BigInt(campaign.discount_value)
  if (ticketSubtotal < minimum) {
    throw new HttpError(
      409,
      'PROMOTION_UNAVAILABLE',
      'This promotion is not available for checkout.',
    )
  }
  const discount =
    campaign.discount_type === 'fixed' ? configured : (ticketSubtotal * configured) / 10_000n
  const applied = [discount, maximum, ticketSubtotal].reduce((lowest, value) =>
    value < lowest ? value : lowest,
  )
  if (applied <= 0n) {
    throw new HttpError(
      409,
      'PROMOTION_UNAVAILABLE',
      'This promotion is not available for checkout.',
    )
  }
  return applied
}

export async function reservePromotionClaim(
  client: PoolClient,
  input: {
    campaignId: string
    version: number
    orderId: string
    ownerId: string
    amount: bigint
    currency: string
  },
): Promise<void> {
  const selected = await client.query<{
    id: string
    version: number
    maximum_redemptions: number
    maximum_per_member: number
    reservation_count: number
    redemption_count: number
    valid_from: Date
    valid_until: Date | null
  }>(
    'select id, version, maximum_redemptions, maximum_per_member, reservation_count, redemption_count, ' +
      'valid_from, valid_until from booking.promotion_campaigns ' +
      "where id = $1 and version = $2 and status = 'published' for update",
    [input.campaignId, input.version],
  )
  const campaign = selected.rows[0]
  const currentTime = await client.query<{ now: Date }>('select clock_timestamp() as now')
  const now = currentTime.rows[0]!.now.getTime()
  if (
    !campaign ||
    campaign.valid_from.getTime() > now ||
    (campaign.valid_until !== null && campaign.valid_until.getTime() <= now)
  ) {
    throw new HttpError(409, 'PROMOTION_UNAVAILABLE', 'This promotion is no longer available.')
  }
  if (campaign.reservation_count + campaign.redemption_count >= campaign.maximum_redemptions) {
    throw new HttpError(409, 'PROMOTION_LIMIT_REACHED', 'This promotion is no longer available.')
  }

  const memberClaims = await client.query<{ claim_count: number }>(
    'select count(*)::integer as claim_count from booking.promotion_claims ' +
      "where campaign_id = $1 and owner_id = $2 and status in ('reserved', 'captured')",
    [input.campaignId, input.ownerId],
  )
  if ((memberClaims.rows[0]?.claim_count ?? 0) >= campaign.maximum_per_member) {
    throw new HttpError(409, 'PROMOTION_MEMBER_LIMIT', 'This promotion is no longer available.')
  }

  await client.query(
    'insert into booking.promotion_claims ' +
      '(campaign_id, order_id, owner_id, discount_amount, currency) ' +
      'values ($1, $2, $3, $4, $5)',
    [input.campaignId, input.orderId, input.ownerId, input.amount.toString(), input.currency],
  )
  const reserved = await client.query(
    'update booking.promotion_campaigns set reservation_count = reservation_count + 1 ' +
      'where id = $1 and version = $2',
    [input.campaignId, input.version],
  )
  if (reserved.rowCount !== 1) throw new Error('Promotion campaign disappeared during reservation')
  await insertPromotionEvent(client, input.orderId, 'promotion.reserved')
}

export async function releasePromotionClaim(client: PoolClient, orderId: string): Promise<void> {
  const claim = await transitionPromotionClaim(client, orderId, 'released')
  if (!claim) return
  const changed = await client.query(
    'update booking.promotion_campaigns set reservation_count = reservation_count - 1 ' +
      'where id = $1 and reservation_count > 0',
    [claim.campaign_id],
  )
  if (changed.rowCount !== 1)
    throw new Error('Promotion campaign reservation counter is inconsistent')
  await insertPromotionEvent(client, orderId, 'promotion.released')
}

export async function capturePromotionClaim(client: PoolClient, orderId: string): Promise<void> {
  const claim = await transitionPromotionClaim(client, orderId, 'captured')
  if (!claim) return
  const changed = await client.query(
    'update booking.promotion_campaigns set reservation_count = reservation_count - 1, ' +
      'redemption_count = redemption_count + 1 where id = $1 and reservation_count > 0',
    [claim.campaign_id],
  )
  if (changed.rowCount !== 1)
    throw new Error('Promotion campaign reservation counter is inconsistent')
  await insertPromotionEvent(client, orderId, 'promotion.captured')
}

export async function releaseOrderStars(client: PoolClient, orderId: string): Promise<void> {
  const selected = await client.query<{ owner_id: string; points: number; status: string }>(
    'select owner_id, points, status from booking.order_star_operations where order_id = $1 for update',
    [orderId],
  )
  const operation = selected.rows[0]
  if (!operation) return
  if (operation.status === 'pending_reserve') {
    await client.query(
      "update booking.order_star_operations set status = 'released', updated_at = now() where order_id = $1",
      [orderId],
    )
    return
  }
  if (['released', 'failed', 'release_pending', 'release_inflight'].includes(operation.status))
    return
  if (operation.status === 'captured') {
    throw new HttpError(409, 'STARS_ALREADY_CAPTURED', 'Captured Stars cannot be released.')
  }
  if (!['reserve_inflight', 'reserved'].includes(operation.status)) {
    throw new HttpError(409, 'STARS_OPERATION_CONFLICT', 'The Stars operation cannot be released.')
  }
  await client.query(
    "update booking.order_star_operations set status = 'release_pending', updated_at = now() where order_id = $1",
    [orderId],
  )
  await client.query(
    'insert into booking.hold_events_outbox (aggregate_id, event_type, payload) ' +
      "select order_row.hold_id, 'stars.release', jsonb_build_object(" +
      "'orderId', order_row.id, 'userId', operation.owner_id, 'points', operation.points) " +
      'from booking.orders order_row where order_row.id = $1',
    [orderId],
  )
}

export async function queueOrderBenefitsCapture(
  client: PoolClient,
  orderId: string,
): Promise<void> {
  await capturePromotionClaim(client, orderId)
  const selected = await client.query<{ owner_id: string; points: number; status: string }>(
    'select owner_id, points, status from booking.order_star_operations where order_id = $1 for update',
    [orderId],
  )
  const operation = selected.rows[0]
  if (!operation || ['captured', 'capture_pending', 'capture_inflight'].includes(operation.status))
    return
  if (operation.status !== 'reserved') {
    throw new HttpError(
      409,
      'STARS_OPERATION_PENDING',
      'Stars reservation is not ready to capture.',
    )
  }
  await client.query(
    "update booking.order_star_operations set status = 'capture_pending', updated_at = now() where order_id = $1",
    [orderId],
  )
  await client.query(
    'insert into booking.hold_events_outbox (aggregate_id, event_type, payload) ' +
      "select order_row.hold_id, 'stars.capture', jsonb_build_object(" +
      "'orderId', order_row.id, 'userId', operation.owner_id, 'points', operation.points) " +
      'from booking.orders order_row where order_row.id = $1',
    [orderId],
  )
}

export interface StarsEarningTerms {
  starsEarnPercent: number
  starsMinorPerPoint?: number
  starsCurrency?: string
}

/** Stars earned on the amount actually paid, rounded down. */
export function earnedStars(terms: StarsEarningTerms, amount: bigint, currency: string): number {
  if (!terms.starsMinorPerPoint || terms.starsCurrency !== currency) return 0
  const points = (amount * BigInt(terms.starsEarnPercent)) / 100n / BigInt(terms.starsMinorPerPoint)
  return Number(points > 1_000_000n ? 1_000_000n : points)
}

export async function queueOrderStarsEarning(
  client: PoolClient,
  orderId: string,
  points: number,
): Promise<void> {
  if (points < 1) return
  await client.query(
    'insert into booking.hold_events_outbox (aggregate_id, event_type, payload) ' +
      "select order_row.hold_id, 'stars.earn', jsonb_build_object(" +
      "'orderId', order_row.id, 'userId', order_row.owner_id, 'points', $2::integer) " +
      'from booking.orders order_row where order_row.id = $1',
    [orderId, points],
  )
}

export async function queueTicketEmail(
  client: PoolClient,
  orderId: string,
  starsEarned: number,
): Promise<void> {
  await client.query(
    'insert into booking.hold_events_outbox (aggregate_id, event_type, payload) ' +
      "select order_row.hold_id, 'order.email', jsonb_build_object(" +
      "'orderId', order_row.id, 'userId', order_row.owner_id, 'starsEarned', $2::integer) " +
      'from booking.orders order_row where order_row.id = $1',
    [orderId, starsEarned],
  )
}

async function transitionPromotionClaim(
  client: PoolClient,
  orderId: string,
  target: 'captured' | 'released',
): Promise<{ campaign_id: string } | null> {
  const changed = await client.query<{ campaign_id: string }>(
    'update booking.promotion_claims set status = $2, updated_at = now() ' +
      "where order_id = $1 and status = 'reserved' returning campaign_id",
    [orderId, target],
  )
  if (changed.rows[0]) return changed.rows[0]
  const existing = await client.query<{ status: string }>(
    'select status from booking.promotion_claims where order_id = $1',
    [orderId],
  )
  if (!existing.rows[0] || existing.rows[0].status === target) return null
  throw new HttpError(409, 'PROMOTION_CLAIM_CONFLICT', 'The promotion claim cannot change state.')
}

async function insertPromotionEvent(
  client: PoolClient,
  orderId: string,
  eventType: 'promotion.reserved' | 'promotion.captured' | 'promotion.released',
): Promise<void> {
  await client.query(
    'insert into booking.hold_events_outbox (aggregate_id, event_type, payload) ' +
      "select order_row.hold_id, $2, jsonb_build_object('orderId', order_row.id, " +
      "'ownerId', order_row.owner_id, 'totalAmount', order_row.total_amount, " +
      "'currency', order_row.currency) from booking.orders order_row where order_row.id = $1",
    [orderId, eventType],
  )
}
