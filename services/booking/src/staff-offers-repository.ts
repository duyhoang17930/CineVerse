import { createHash } from 'node:crypto'
import { withStaffCommand, type Pool, type PoolClient } from '@cineverse/database'
import type {
  AdminBookingConcessionCreate,
  AdminBookingConcessionRecord,
  AdminBookingConcessionUpdate,
  AdminBookingOfferAuditEvent,
  AdminBookingOfferAuditQuery,
  AdminBookingOfferCommand,
  AdminBookingOfferListQuery,
  AdminBookingOrderQuery,
  AdminBookingOrderSummary,
  AdminBookingOverview,
  AdminBookingPromotionCreate,
  AdminBookingPromotionRecord,
  AdminBookingPromotionUpdate,
} from '@cineverse/contracts'
import { HttpError } from '@cineverse/http'

type Queryable = Pool | PoolClient
type OfferEntity = 'concession_price' | 'promotion_campaign'
type IdempotencyAction = 'created' | 'updated' | 'deleted' | 'published' | 'archived' | 'revised'
type OfferPermission = 'booking.offers.manage' | 'booking.offers.publish'

export interface StaffOfferContext {
  actorId: string
  requestId: string
  idempotencyKey: string
}

/** Dashboard day boundaries follow the cinema operating timezone. */
export const bookingOverviewTimezone = 'Asia/Ho_Chi_Minh'
const overviewCurrency = 'VND'

const iso = (column: string) => `(to_json(${column}) #>> '{}')`
const currentExpression =
  "(status = 'published' and valid_from <= clock_timestamp() and " +
  '(valid_until is null or valid_until > clock_timestamp()))'

const concessionColumns = `id, code, locale, version, label, amount::text as amount,
  currency::text as currency, ${iso('valid_from')} as "validFrom",
  ${iso('valid_until')} as "validUntil", source_owner as "sourceOwner",
  source_reference as "sourceReference", status, ${currentExpression} as "isCurrent",
  ${iso('published_at')} as "publishedAt", ${iso('archived_at')} as "archivedAt",
  ${iso('created_at')} as "createdAt", ${iso('updated_at')} as "updatedAt"`

const promotionColumns = `id, version, label, locale, currency::text as currency,
  discount_type as "discountType", discount_value::text as "discountValue",
  maximum_discount::text as "maximumDiscount",
  minimum_ticket_subtotal::text as "minimumTicketSubtotal",
  maximum_redemptions as "maximumRedemptions", maximum_per_member as "maximumPerMember",
  reservation_count as "reservationCount", redemption_count as "redemptionCount",
  ${iso('valid_from')} as "validFrom", ${iso('valid_until')} as "validUntil",
  funding_owner as "fundingOwner", source_owner as "sourceOwner",
  source_reference as "sourceReference", status, ${currentExpression} as "isCurrent",
  ${iso('published_at')} as "publishedAt", ${iso('archived_at')} as "archivedAt",
  ${iso('created_at')} as "createdAt", ${iso('updated_at')} as "updatedAt"`

/** Same normalisation checkout uses in publishedPromotionByCode. */
export function voucherCodeHash(code: string): string {
  return createHash('sha256').update(code.trim().toUpperCase()).digest('hex')
}

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex')
}

function likePattern(value: string | undefined): string | null {
  if (!value) return null
  return '%' + value.replace(/[\\%_]/g, (match) => '\\' + match) + '%'
}

/* ================================================================ reads */

export async function listConcessionRecords(
  pool: Pool,
  query: AdminBookingOfferListQuery,
): Promise<AdminBookingConcessionRecord[]> {
  const result = await pool.query<AdminBookingConcessionRecord>(
    `select ${concessionColumns}
     from booking.concession_prices
     where ($1::text is null or locale = $1)
       and ($2::text is null or status = $2)
       and ($3::boolean is null or ${currentExpression} = $3)
       and ($4::text is null or code ilike $4 or label ilike $4)
       and ($5::uuid is null or (code, locale, -version, id) >
         (select code, locale, -version, id from booking.concession_prices where id = $5))
     order by code, locale, version desc, id
     limit $6`,
    [
      query.locale ?? null,
      query.status ?? null,
      query.current === undefined ? null : query.current === 'true',
      likePattern(query.q),
      query.cursor ?? null,
      query.limit + 1,
    ],
  )
  return result.rows
}

export async function readConcessionRecord(
  db: Queryable,
  id: string,
): Promise<AdminBookingConcessionRecord | null> {
  const result = await db.query<AdminBookingConcessionRecord>(
    `select ${concessionColumns} from booking.concession_prices where id = $1`,
    [id],
  )
  return result.rows[0] ?? null
}

export async function listPromotionRecords(
  pool: Pool,
  query: AdminBookingOfferListQuery,
): Promise<AdminBookingPromotionRecord[]> {
  const result = await pool.query<AdminBookingPromotionRecord>(
    `select ${promotionColumns}
     from booking.promotion_campaigns
     where ($1::text is null or locale = $1)
       and ($2::text is null or status = $2)
       and ($3::boolean is null or ${currentExpression} = $3)
       and ($4::text is null or label ilike $4)
       and ($5::uuid is null or (created_at, id) <
         (select created_at, id from booking.promotion_campaigns where id = $5))
     order by created_at desc, id desc
     limit $6`,
    [
      query.locale ?? null,
      query.status ?? null,
      query.current === undefined ? null : query.current === 'true',
      likePattern(query.q),
      query.cursor ?? null,
      query.limit + 1,
    ],
  )
  return result.rows
}

export async function readPromotionRecord(
  db: Queryable,
  id: string,
): Promise<AdminBookingPromotionRecord | null> {
  const result = await db.query<AdminBookingPromotionRecord>(
    `select ${promotionColumns} from booking.promotion_campaigns where id = $1`,
    [id],
  )
  return result.rows[0] ?? null
}

/** Staff order monitor: no owner, hold, quote or payment identifiers leave the service. */
export async function listStaffOrders(
  pool: Pool,
  query: AdminBookingOrderQuery,
): Promise<AdminBookingOrderSummary[]> {
  const result = await pool.query<AdminBookingOrderSummary>(
    `select o.id, o.session_id as "sessionId", o.status,
       o.total_amount::text as "totalAmount", o.currency::text as currency,
       coalesce(sum(l.quantity) filter (where l.kind = 'ticket'), 0)::integer as "ticketCount",
       coalesce(sum(l.quantity) filter (where l.kind = 'concession'), 0)::integer as "concessionCount",
       coalesce(-sum(l.total_amount) filter (where l.kind = 'discount'), 0)::text as "discountAmount",
       ${iso('o.created_at')} as "createdAt", ${iso('o.updated_at')} as "updatedAt"
     from booking.orders o
     left join booking.order_lines l on l.order_id = o.id
     where ($1::text is null or o.status = $1)
       and ($2::uuid is null or (o.created_at, o.id) <
         (select created_at, id from booking.orders where id = $2))
     group by o.id
     order by o.created_at desc, o.id desc
     limit $3`,
    [query.status ?? null, query.cursor ?? null, query.limit + 1],
  )
  return result.rows
}

export async function listOfferAudit(
  pool: Pool,
  query: AdminBookingOfferAuditQuery,
): Promise<AdminBookingOfferAuditEvent[]> {
  const result = await pool.query<AdminBookingOfferAuditEvent>(
    `select id::text as id, action, from_status as "fromStatus", to_status as "toStatus", version,
       changed_fields as "changedFields", actor_id::text as "actorId",
       permission_name as permission, request_id::text as "requestId",
       ${iso('occurred_at')} as "occurredAt"
     from booking.offer_audit_log
     where entity_type = $1 and entity_id = $2
     order by occurred_at desc, id desc
     limit 50`,
    [query.entityType, query.entityId],
  )
  return result.rows.map((row) => ({
    ...row,
    // The audit records field names only; never surface the voucher hash column name.
    changedFields: row.changedFields.map((field) =>
      field === 'code_hash' ? 'voucher_code' : field,
    ),
  }))
}

export async function readBookingOverview(pool: Pool): Promise<AdminBookingOverview> {
  const tz = bookingOverviewTimezone
  const [statuses, daily, today, concessions, promotions, usage, holds, now] = await Promise.all([
    pool.query<{ status: string; count: number }>(
      'select status, count(*)::integer as count from booking.orders group by status',
    ),
    pool.query<{ date: string; orders: number; paidOrders: number; revenue: string }>(
      `select day::date::text as date,
         count(o.id)::integer as orders,
         count(o.id) filter (where o.status in ('paid', 'confirmed'))::integer as "paidOrders",
         coalesce(sum(o.total_amount) filter (
           where o.status in ('paid', 'confirmed') and o.currency = $2), 0)::text as revenue
       from generate_series(
         (clock_timestamp() at time zone $1)::date - 13,
         (clock_timestamp() at time zone $1)::date,
         interval '1 day') as day
       left join booking.orders o
         on (o.created_at at time zone $1)::date = day::date
         and o.created_at >= clock_timestamp() - interval '15 days'
       group by day
       order by day`,
      [tz, overviewCurrency],
    ),
    pool.query<{ orders: number; revenue: string }>(
      `select count(*)::integer as orders,
         coalesce(sum(total_amount) filter (
           where status in ('paid', 'confirmed') and currency = $2), 0)::text as revenue
       from booking.orders
       where (created_at at time zone $1)::date = (clock_timestamp() at time zone $1)::date`,
      [tz, overviewCurrency],
    ),
    pool.query<{ active: number; published: number; draft: number; archived: number }>(
      `select count(*) filter (where ${currentExpression})::integer as active,
         count(*) filter (where status = 'published')::integer as published,
         count(*) filter (where status = 'draft')::integer as draft,
         count(*) filter (where status = 'archived')::integer as archived
       from booking.concession_prices`,
    ),
    pool.query<{ active: number; published: number; draft: number; archived: number }>(
      `select count(*) filter (where ${currentExpression})::integer as active,
         count(*) filter (where status = 'published')::integer as published,
         count(*) filter (where status = 'draft')::integer as draft,
         count(*) filter (where status = 'archived')::integer as archived
       from booking.promotion_campaigns`,
    ),
    pool.query<{
      id: string
      label: string
      reservationCount: number
      redemptionCount: number
      maximumRedemptions: number
    }>(
      `select id, label, reservation_count as "reservationCount",
         redemption_count as "redemptionCount", maximum_redemptions as "maximumRedemptions"
       from booking.promotion_campaigns
       where ${currentExpression}
       order by (reservation_count + redemption_count)::numeric / maximum_redemptions desc, id
       limit 10`,
    ),
    pool.query<{ active: number }>(
      `select count(*)::integer as active from booking.seat_holds
       where status = 'active' and expires_at > clock_timestamp()`,
    ),
    pool.query<{ now: string }>(`select ${iso('clock_timestamp()')} as now`),
  ])

  const byStatus = {
    awaiting_payment: 0,
    cancelled: 0,
    expired: 0,
    paid: 0,
    confirmed: 0,
    reconciliation: 0,
  }
  let total = 0
  for (const row of statuses.rows) {
    if (row.status in byStatus) byStatus[row.status as keyof typeof byStatus] = row.count
    total += row.count
  }
  const revenue14 = daily.rows.reduce((sum, row) => sum + BigInt(row.revenue), 0n)
  return {
    generatedAt: now.rows[0]!.now,
    timezone: tz,
    currency: overviewCurrency,
    orders: { total, today: today.rows[0]?.orders ?? 0, byStatus },
    revenue: { last14Days: revenue14.toString(), today: today.rows[0]?.revenue ?? '0' },
    daily: daily.rows,
    concessions: concessions.rows[0]!,
    promotions: {
      ...promotions.rows[0]!,
      usage: usage.rows.map((row) => ({
        ...row,
        usagePercent: Math.min(
          100,
          Math.round(
            ((row.reservationCount + row.redemptionCount) / row.maximumRedemptions) * 1000,
          ) / 10,
        ),
      })),
    },
    seatHolds: { active: holds.rows[0]?.active ?? 0 },
  }
}

/* ================================================================ writes */

interface CommandOutcome {
  id: string
  replay: boolean
  deleted?: boolean
}

async function runOfferCommand(
  pool: Pool,
  context: StaffOfferContext,
  options: {
    permission: OfferPermission
    entityType: OfferEntity
    action: IdempotencyAction
    fingerprint: unknown
  },
  command: (client: PoolClient) => Promise<string>,
): Promise<CommandOutcome> {
  const keyHash = sha256(context.idempotencyKey)
  const fingerprint = sha256(JSON.stringify(options.fingerprint))
  try {
    return await withStaffCommand(
      pool,
      { actorId: context.actorId, requestId: context.requestId, permission: options.permission },
      async (client) => {
        await client.query('select pg_advisory_xact_lock(hashtextextended($1, 0))', [
          `booking-staff:${context.actorId}:${keyHash}`,
        ])
        const previous = await client.query<{
          request_fingerprint: string
          entity_type: OfferEntity
          entity_id: string
          action: IdempotencyAction
        }>(
          'select request_fingerprint, entity_type, entity_id, action from booking.staff_idempotency ' +
            'where staff_id = $1 and key_hash = $2',
          [context.actorId, keyHash],
        )
        const row = previous.rows[0]
        if (row) {
          if (row.request_fingerprint !== fingerprint || row.entity_type !== options.entityType) {
            throw new HttpError(
              409,
              'IDEMPOTENCY_KEY_REUSED',
              'Khóa yêu cầu này đã được dùng cho thay đổi khác.',
            )
          }
          return { id: row.entity_id, replay: true, deleted: row.action === 'deleted' }
        }
        const id = await command(client)
        await client.query(
          'insert into booking.staff_idempotency ' +
            '(staff_id, key_hash, request_fingerprint, entity_type, entity_id, action) ' +
            'values ($1, $2, $3, $4, $5, $6)',
          [context.actorId, keyHash, fingerprint, options.entityType, id, options.action],
        )
        return { id, replay: false, deleted: options.action === 'deleted' }
      },
    )
  } catch (error) {
    throw mapOfferMutationError(error)
  }
}

function mapOfferMutationError(error: unknown): Error {
  if (error instanceof HttpError) return error
  if (error && typeof error === 'object' && 'code' in error) {
    const code = (error as { code?: unknown }).code
    const constraint = (error as { constraint?: unknown }).constraint
    if (code === '23505') {
      if (constraint === 'promotion_campaigns_code_current_idx') {
        return new HttpError(
          409,
          'PROMOTION_CODE_ACTIVE',
          'Mã khuyến mãi này đang có một phiên bản phát hành. Hãy lưu trữ phiên bản đó trước.',
        )
      }
      return new HttpError(
        409,
        'OFFER_VERSION_EXISTS',
        'Phiên bản này vừa được tạo bởi yêu cầu khác. Hãy tải lại và thử lại.',
      )
    }
    if (code === '23514' || code === '22003' || code === '22007' || code === '22008') {
      return new HttpError(400, 'OFFER_INVALID', 'Kiểm tra lại các trường đã nhập.')
    }
    if (code === 'P0001') {
      return new HttpError(
        409,
        'OFFER_TRANSITION_INVALID',
        'Trạng thái hiện tại của bản ghi không cho phép thao tác này.',
      )
    }
  }
  return error instanceof Error ? error : new Error('Booking offer command failed')
}

async function lockOffer(
  client: PoolClient,
  table: 'booking.concession_prices' | 'booking.promotion_campaigns',
  id: string,
  expectedUpdatedAt: string,
  allowed: Array<'draft' | 'published' | 'archived'>,
): Promise<Record<string, unknown> & { status: string; window_ended: boolean }> {
  const result = await client.query<
    Record<string, unknown> & { status: string; stale: boolean; window_ended: boolean }
  >(
    `select *, updated_at is distinct from $2::timestamptz as stale,
       (valid_until is not null and valid_until <= clock_timestamp()) as window_ended
     from ${table} where id = $1 for update`,
    [id, expectedUpdatedAt],
  )
  const row = result.rows[0]
  if (!row) throw new HttpError(404, 'OFFER_NOT_FOUND', 'Không tìm thấy ưu đãi.')
  if (row.stale) {
    throw new HttpError(
      409,
      'OFFER_VERSION_CONFLICT',
      'Bản ghi đã thay đổi. Hãy tải lại trước khi lưu.',
    )
  }
  if (!allowed.includes(row.status as 'draft')) {
    throw new HttpError(
      409,
      'OFFER_STATE_INVALID',
      row.status === 'draft'
        ? 'Bản nháp chưa được phát hành.'
        : 'Chỉ có thể chỉnh sửa hoặc xóa bản nháp. Hãy tạo phiên bản mới.',
    )
  }
  return row
}

async function lockGroup(client: PoolClient, key: string): Promise<void> {
  await client.query('select pg_advisory_xact_lock(hashtextextended($1, 0))', [key])
}

/* -------------------------------------------------------- concessions */

export async function createConcessionDraft(
  pool: Pool,
  context: StaffOfferContext,
  input: AdminBookingConcessionCreate,
): Promise<{ data: AdminBookingConcessionRecord; replay: boolean }> {
  const outcome = await runOfferCommand(
    pool,
    context,
    {
      permission: 'booking.offers.manage',
      entityType: 'concession_price',
      action: 'created',
      fingerprint: { op: 'concession.create', input },
    },
    async (client) => {
      await lockGroup(client, `concession:${input.code}:${input.locale}`)
      const inserted = await client.query<{ id: string }>(
        `insert into booking.concession_prices
           (code, locale, version, label, amount, currency, valid_from, valid_until,
            source_owner, source_reference)
         select $1, $2, coalesce(max(version), 0) + 1, $3, $4, $5, $6, $7, $8, $9
         from booking.concession_prices where code = $1 and locale = $2
         returning id`,
        [
          input.code,
          input.locale,
          input.label,
          input.amount,
          input.currency,
          input.validFrom,
          input.validUntil ?? null,
          input.sourceOwner,
          input.sourceReference,
        ],
      )
      return inserted.rows[0]!.id
    },
  )
  return { data: await mustReadConcession(pool, outcome.id), replay: outcome.replay }
}

export async function updateConcessionDraft(
  pool: Pool,
  context: StaffOfferContext,
  id: string,
  input: AdminBookingConcessionUpdate,
): Promise<{ data: AdminBookingConcessionRecord; replay: boolean }> {
  const outcome = await runOfferCommand(
    pool,
    context,
    {
      permission: 'booking.offers.manage',
      entityType: 'concession_price',
      action: 'updated',
      fingerprint: { op: 'concession.update', id, input },
    },
    async (client) => {
      await lockOffer(client, 'booking.concession_prices', id, input.expectedUpdatedAt, ['draft'])
      await client.query(
        `update booking.concession_prices set
           label = $2, amount = $3, currency = $4, valid_from = $5, valid_until = $6,
           source_owner = $7, source_reference = $8, updated_at = clock_timestamp()
         where id = $1 and status = 'draft'`,
        [
          id,
          input.label,
          input.amount,
          input.currency,
          input.validFrom,
          input.validUntil ?? null,
          input.sourceOwner,
          input.sourceReference,
        ],
      )
      return id
    },
  )
  return { data: await mustReadConcession(pool, outcome.id), replay: outcome.replay }
}

export async function deleteConcessionDraft(
  pool: Pool,
  context: StaffOfferContext,
  id: string,
  expectedUpdatedAt: string,
): Promise<{ data: { id: string; deleted: true }; replay: boolean }> {
  const outcome = await runOfferCommand(
    pool,
    context,
    {
      permission: 'booking.offers.manage',
      entityType: 'concession_price',
      action: 'deleted',
      fingerprint: { op: 'concession.delete', id, expectedUpdatedAt },
    },
    async (client) => {
      await lockOffer(client, 'booking.concession_prices', id, expectedUpdatedAt, ['draft'])
      await client.query(
        "delete from booking.concession_prices where id = $1 and status = 'draft'",
        [id],
      )
      return id
    },
  )
  return { data: { id: outcome.id, deleted: true }, replay: outcome.replay }
}

/**
 * Publish/archive/revise one concession price version.
 *
 * Publishing supersedes overlapping published versions of the same code and locale in the
 * same transaction so checkout always sees exactly one current price: a version that started
 * earlier is closed at the new version's validFrom; one that starts inside the new window is
 * archived.
 */
export async function commandConcession(
  pool: Pool,
  context: StaffOfferContext,
  id: string,
  command: AdminBookingOfferCommand,
): Promise<{ data: AdminBookingConcessionRecord; replay: boolean; created: boolean }> {
  const permission = concessionPermission(command.action)
  const outcome = await runOfferCommand(
    pool,
    context,
    {
      permission,
      entityType: 'concession_price',
      action: commandAction(command.action),
      fingerprint: { op: 'concession.command', id, command },
    },
    async (client) => {
      if (command.action === 'publish') {
        const row = await lockOffer(
          client,
          'booking.concession_prices',
          id,
          command.expectedUpdatedAt,
          ['draft'],
        )
        if (row.window_ended) {
          throw new HttpError(
            409,
            'OFFER_WINDOW_ENDED',
            'Thời gian hiệu lực đã kết thúc. Hãy sửa ngày trước khi xuất bản.',
          )
        }
        await lockGroup(client, `concession:${String(row.code)}:${String(row.locale)}`)
        // Close earlier versions at the new start; archive versions that start inside the window.
        await client.query(
          `update booking.concession_prices previous set
             valid_until = current.valid_from, updated_at = clock_timestamp()
           from booking.concession_prices current
           where current.id = $1 and previous.id <> current.id
             and previous.code = current.code and previous.locale = current.locale
             and previous.status = 'published'
             and previous.valid_from < current.valid_from
             and (previous.valid_until is null or previous.valid_until > current.valid_from)`,
          [id],
        )
        await client.query(
          `update booking.concession_prices previous set
             status = 'archived', archived_at = clock_timestamp(), updated_at = clock_timestamp()
           from booking.concession_prices current
           where current.id = $1 and previous.id <> current.id
             and previous.code = current.code and previous.locale = current.locale
             and previous.status = 'published'
             and previous.valid_from >= current.valid_from
             and (current.valid_until is null or previous.valid_from < current.valid_until)`,
          [id],
        )
        await client.query(
          `update booking.concession_prices set status = 'published',
             published_at = clock_timestamp(), updated_at = clock_timestamp()
           where id = $1 and status = 'draft'`,
          [id],
        )
        return id
      }
      if (command.action === 'archive') {
        await lockOffer(client, 'booking.concession_prices', id, command.expectedUpdatedAt, [
          'published',
        ])
        await client.query(
          `update booking.concession_prices set status = 'archived',
             archived_at = clock_timestamp(), updated_at = clock_timestamp()
           where id = $1 and status = 'published'`,
          [id],
        )
        return id
      }
      const source = await lockOffer(
        client,
        'booking.concession_prices',
        id,
        command.expectedUpdatedAt,
        ['published', 'archived'],
      )
      await lockGroup(client, `concession:${String(source.code)}:${String(source.locale)}`)
      const inserted = await client.query<{ id: string }>(
        `with start as (
           select greatest(source.valid_from,
             date_trunc('minute', clock_timestamp()) + interval '1 minute') as next_from,
             source.*
           from booking.concession_prices source where source.id = $1
         )
         insert into booking.concession_prices
           (code, locale, version, label, amount, currency, valid_from, valid_until,
            source_owner, source_reference)
         select start.code, start.locale,
           (select max(version) + 1 from booking.concession_prices
             where code = start.code and locale = start.locale),
           start.label, start.amount, start.currency, start.next_from,
           case when start.valid_until > start.next_from then start.valid_until end,
           start.source_owner, start.source_reference
         from start
         returning id`,
        [id],
      )
      return inserted.rows[0]!.id
    },
  )
  return {
    data: await mustReadConcession(pool, outcome.id),
    replay: outcome.replay,
    created: command.action === 'revise',
  }
}

function concessionPermission(action: AdminBookingOfferCommand['action']): OfferPermission {
  return action === 'revise' ? 'booking.offers.manage' : 'booking.offers.publish'
}
export { concessionPermission as offerCommandPermission }

async function mustReadConcession(pool: Pool, id: string): Promise<AdminBookingConcessionRecord> {
  const record = await readConcessionRecord(pool, id)
  if (!record) throw new HttpError(404, 'OFFER_NOT_FOUND', 'Không tìm thấy ưu đãi.')
  return record
}

/* -------------------------------------------------------- promotions */

export async function createPromotionDraft(
  pool: Pool,
  context: StaffOfferContext,
  input: AdminBookingPromotionCreate,
): Promise<{ data: AdminBookingPromotionRecord; replay: boolean }> {
  const { code, ...terms } = input
  const codeHash = voucherCodeHash(code)
  const outcome = await runOfferCommand(
    pool,
    context,
    {
      permission: 'booking.offers.manage',
      entityType: 'promotion_campaign',
      action: 'created',
      fingerprint: { op: 'promotion.create', codeHash, terms },
    },
    async (client) => {
      await lockGroup(client, `promotion:${codeHash}:${terms.locale}`)
      const inserted = await client.query<{ id: string }>(
        `insert into booking.promotion_campaigns
           (code_hash, version, locale, label, currency, discount_type, discount_value,
            maximum_discount, minimum_ticket_subtotal, maximum_redemptions, maximum_per_member,
            valid_from, valid_until, funding_owner, source_owner, source_reference)
         select $1, coalesce(max(version), 0) + 1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
           $11, $12, $13, $14, $15
         from booking.promotion_campaigns where code_hash = $1 and locale = $2
         returning id`,
        [codeHash, terms.locale, ...promotionTermValues(terms)],
      )
      return inserted.rows[0]!.id
    },
  )
  return { data: await mustReadPromotion(pool, outcome.id), replay: outcome.replay }
}

function promotionTermValues(
  terms: Omit<AdminBookingPromotionUpdate, 'code' | 'expectedUpdatedAt'>,
): unknown[] {
  return [
    terms.label,
    terms.currency,
    terms.discountType,
    terms.discountValue,
    terms.maximumDiscount,
    terms.minimumTicketSubtotal,
    terms.maximumRedemptions,
    terms.maximumPerMember,
    terms.validFrom,
    terms.validUntil ?? null,
    terms.fundingOwner,
    terms.sourceOwner,
    terms.sourceReference,
  ]
}

export async function updatePromotionDraft(
  pool: Pool,
  context: StaffOfferContext,
  id: string,
  input: AdminBookingPromotionUpdate,
): Promise<{ data: AdminBookingPromotionRecord; replay: boolean }> {
  const { code, expectedUpdatedAt, ...terms } = input
  const codeHash = code ? voucherCodeHash(code) : null
  const outcome = await runOfferCommand(
    pool,
    context,
    {
      permission: 'booking.offers.manage',
      entityType: 'promotion_campaign',
      action: 'updated',
      fingerprint: { op: 'promotion.update', id, codeHash, expectedUpdatedAt, terms },
    },
    async (client) => {
      const row = await lockOffer(client, 'booking.promotion_campaigns', id, expectedUpdatedAt, [
        'draft',
      ])
      if (codeHash && codeHash !== row.code_hash) {
        await lockGroup(client, `promotion:${codeHash}:${String(row.locale)}`)
        await client.query(
          `update booking.promotion_campaigns set code_hash = $2,
             version = (select coalesce(max(version), 0) + 1 from booking.promotion_campaigns
               where code_hash = $2 and locale = $3)
           where id = $1 and status = 'draft'`,
          [id, codeHash, row.locale],
        )
      }
      await client.query(
        `update booking.promotion_campaigns set
           label = $2, currency = $3, discount_type = $4, discount_value = $5,
           maximum_discount = $6, minimum_ticket_subtotal = $7, maximum_redemptions = $8,
           maximum_per_member = $9, valid_from = $10, valid_until = $11, funding_owner = $12,
           source_owner = $13, source_reference = $14, updated_at = clock_timestamp()
         where id = $1 and status = 'draft'`,
        [id, ...promotionTermValues(terms)],
      )
      return id
    },
  )
  return { data: await mustReadPromotion(pool, outcome.id), replay: outcome.replay }
}

export async function deletePromotionDraft(
  pool: Pool,
  context: StaffOfferContext,
  id: string,
  expectedUpdatedAt: string,
): Promise<{ data: { id: string; deleted: true }; replay: boolean }> {
  const outcome = await runOfferCommand(
    pool,
    context,
    {
      permission: 'booking.offers.manage',
      entityType: 'promotion_campaign',
      action: 'deleted',
      fingerprint: { op: 'promotion.delete', id, expectedUpdatedAt },
    },
    async (client) => {
      await lockOffer(client, 'booking.promotion_campaigns', id, expectedUpdatedAt, ['draft'])
      await client.query(
        "delete from booking.promotion_campaigns where id = $1 and status = 'draft'",
        [id],
      )
      return id
    },
  )
  return { data: { id: outcome.id, deleted: true }, replay: outcome.replay }
}

/**
 * Publish/archive/revise one promotion campaign. Only one published campaign may hold a
 * voucher code per locale and currency; publishing another is rejected (409) rather than
 * auto-superseding, so redemption caps are never silently reset.
 */
export async function commandPromotion(
  pool: Pool,
  context: StaffOfferContext,
  id: string,
  command: AdminBookingOfferCommand,
): Promise<{ data: AdminBookingPromotionRecord; replay: boolean; created: boolean }> {
  const outcome = await runOfferCommand(
    pool,
    context,
    {
      permission: concessionPermission(command.action),
      entityType: 'promotion_campaign',
      action: commandAction(command.action),
      fingerprint: { op: 'promotion.command', id, command },
    },
    async (client) => {
      if (command.action === 'publish') {
        const row = await lockOffer(
          client,
          'booking.promotion_campaigns',
          id,
          command.expectedUpdatedAt,
          ['draft'],
        )
        if (row.window_ended) {
          throw new HttpError(
            409,
            'OFFER_WINDOW_ENDED',
            'Thời gian hiệu lực đã kết thúc. Hãy sửa ngày trước khi xuất bản.',
          )
        }
        await lockGroup(client, `promotion:${String(row.code_hash)}:${String(row.locale)}`)
        const active = await client.query(
          `select 1 from booking.promotion_campaigns
           where code_hash = $1 and locale = $2 and currency = $3 and status = 'published'`,
          [row.code_hash, row.locale, row.currency],
        )
        if (active.rowCount) {
          throw new HttpError(
            409,
            'PROMOTION_CODE_ACTIVE',
            'Mã khuyến mãi này đang có một phiên bản phát hành. Hãy lưu trữ phiên bản đó trước.',
          )
        }
        await client.query(
          `update booking.promotion_campaigns set status = 'published',
             published_at = clock_timestamp(), updated_at = clock_timestamp()
           where id = $1 and status = 'draft'`,
          [id],
        )
        return id
      }
      if (command.action === 'archive') {
        await lockOffer(client, 'booking.promotion_campaigns', id, command.expectedUpdatedAt, [
          'published',
        ])
        await client.query(
          `update booking.promotion_campaigns set status = 'archived',
             archived_at = clock_timestamp(), updated_at = clock_timestamp()
           where id = $1 and status = 'published'`,
          [id],
        )
        return id
      }
      const source = await lockOffer(
        client,
        'booking.promotion_campaigns',
        id,
        command.expectedUpdatedAt,
        ['published', 'archived'],
      )
      await lockGroup(client, `promotion:${String(source.code_hash)}:${String(source.locale)}`)
      const inserted = await client.query<{ id: string }>(
        `with start as (
           select greatest(source.valid_from,
             date_trunc('minute', clock_timestamp()) + interval '1 minute') as next_from,
             source.*
           from booking.promotion_campaigns source where source.id = $1
         )
         insert into booking.promotion_campaigns
           (code_hash, version, locale, label, currency, discount_type, discount_value,
            maximum_discount, minimum_ticket_subtotal, maximum_redemptions, maximum_per_member,
            valid_from, valid_until, funding_owner, source_owner, source_reference)
         select start.code_hash,
           (select max(version) + 1 from booking.promotion_campaigns
             where code_hash = start.code_hash and locale = start.locale),
           start.locale, start.label, start.currency, start.discount_type, start.discount_value,
           start.maximum_discount, start.minimum_ticket_subtotal, start.maximum_redemptions,
           start.maximum_per_member, start.next_from,
           case when start.valid_until > start.next_from then start.valid_until end,
           start.funding_owner, start.source_owner, start.source_reference
         from start
         returning id`,
        [id],
      )
      return inserted.rows[0]!.id
    },
  )
  return {
    data: await mustReadPromotion(pool, outcome.id),
    replay: outcome.replay,
    created: command.action === 'revise',
  }
}

async function mustReadPromotion(pool: Pool, id: string): Promise<AdminBookingPromotionRecord> {
  const record = await readPromotionRecord(pool, id)
  if (!record) throw new HttpError(404, 'OFFER_NOT_FOUND', 'Không tìm thấy ưu đãi.')
  return record
}

function commandAction(action: AdminBookingOfferCommand['action']): IdempotencyAction {
  return action === 'revise' ? 'revised' : action === 'publish' ? 'published' : 'archived'
}
