import type { PoolClient } from '@cineverse/database'
import {
  generateCinemaSeatLayout,
  seatLayoutSchema,
  type AdminCinemaAuditoriumInput,
  type AdminCinemaCityInput,
  type AdminCinemaContact,
  type AdminCinemaEntity,
  type AdminCinemaFacility,
  type AdminCinemaLayoutSpec,
  type AdminCinemaPriceRuleInputParsed,
  type AdminCinemaSessionCommand,
  type AdminCinemaSessionInput,
  type AdminCinemaTicketClassInput,
  type AdminCinemaVenueInputParsed,
  type AdminCinemaWorkflowCommand,
} from '@cineverse/contracts'
import { HttpError } from '@cineverse/http'
import { applyWorkflow, assertEditable, deleteDraft, lockRecord, type LockedRecord } from './staff-command.js'

export interface MutationContext {
  client: PoolClient
  sourceReference: string
}

type Result = { entityType: AdminCinemaEntity; entityId: string }

const conflict = (code: string, message: string) => new HttpError(409, code, message)
const notFound = (message: string) => new HttpError(404, 'CINEMA_RECORD_NOT_FOUND', message)

async function exists(client: PoolClient, sql: string, values: unknown[]): Promise<boolean> {
  const result = await client.query(`select exists (${sql}) as found`, values)
  return Boolean((result.rows[0] as { found?: boolean } | undefined)?.found)
}

interface WorkflowHooks {
  beforePublish?: () => Promise<void>
  beforeArchive?: () => Promise<void>
  afterPublish?: () => Promise<void>
}

async function runWorkflow(
  context: MutationContext,
  entity: AdminCinemaEntity,
  id: string,
  command: AdminCinemaWorkflowCommand,
  hooks: WorkflowHooks = {},
): Promise<Result> {
  const record = await lockRecord(context.client, entity, id, command.expectedUpdatedAt)
  if (command.action === 'publish') await hooks.beforePublish?.()
  if (command.action === 'archive') await hooks.beforeArchive?.()
  const status = await applyWorkflow(
    context.client,
    entity,
    id,
    record.status,
    command.action,
    context.sourceReference,
  )
  if (status === 'published') await hooks.afterPublish?.()
  return { entityType: entity, entityId: id }
}

async function removeDraft(
  context: MutationContext,
  entity: AdminCinemaEntity,
  id: string,
  expectedUpdatedAt: string,
  beforeDelete?: (record: LockedRecord) => Promise<void>,
): Promise<Result> {
  const record = await lockRecord(context.client, entity, id, expectedUpdatedAt)
  if (record.status !== 'draft' || record.published_at) {
    throw conflict(
      'CINEMA_DELETE_NOT_ALLOWED',
      'Chỉ có thể xóa bản nháp chưa từng xuất bản. Hãy lưu trữ bản ghi thay vì xóa.',
    )
  }
  await beforeDelete?.(record)
  await deleteDraft(context.client, entity, id, record)
  return { entityType: entity, entityId: id }
}

/* ------------------------------------------------------------------ cities */

async function assertTimezone(client: PoolClient, timezone: string): Promise<void> {
  if (!(await exists(client, 'select 1 from pg_catalog.pg_timezone_names where name = $1', [timezone]))) {
    throw new HttpError(400, 'CITY_TIMEZONE_INVALID', 'Múi giờ không hợp lệ (ví dụ: Asia/Ho_Chi_Minh).')
  }
}

export async function createCity(context: MutationContext, input: AdminCinemaCityInput): Promise<Result> {
  await assertTimezone(context.client, input.timezone)
  const result = await context.client.query<{ id: string }>(
    `insert into cinema.cities (slug, name, timezone, country_code) values ($1, $2, $3, $4) returning id`,
    [input.slug, input.name, input.timezone, input.countryCode],
  )
  return { entityType: 'cities', entityId: result.rows[0]!.id }
}

export async function updateCity(
  context: MutationContext,
  id: string,
  input: AdminCinemaCityInput & { expectedUpdatedAt: string },
): Promise<Result> {
  const record = await lockRecord(context.client, 'cities', id, input.expectedUpdatedAt)
  assertEditable(record, true)
  await assertTimezone(context.client, input.timezone)
  await context.client.query(
    `update cinema.cities set slug = $2, name = $3, timezone = $4, country_code = $5,
       updated_at = clock_timestamp() where id = $1`,
    [id, input.slug, input.name, input.timezone, input.countryCode],
  )
  return { entityType: 'cities', entityId: id }
}

export async function commandCity(
  context: MutationContext,
  id: string,
  command: AdminCinemaWorkflowCommand,
): Promise<Result> {
  return runWorkflow(context, 'cities', id, command, {
    beforeArchive: async () => {
      if (
        await exists(context.client, `select 1 from cinema.venues where city_id = $1 and status = 'published'`, [
          id,
        ])
      ) {
        throw conflict('CITY_HAS_VENUES', 'Thành phố còn rạp đang xuất bản. Hãy lưu trữ các rạp trước.')
      }
    },
  })
}

export async function deleteCity(context: MutationContext, id: string, expected: string): Promise<Result> {
  return removeDraft(context, 'cities', id, expected)
}

/* ------------------------------------------------------------------ venues */

async function replaceVenueRelations(
  client: PoolClient,
  venueId: string,
  contacts: AdminCinemaContact[],
  facilities: AdminCinemaFacility[],
): Promise<void> {
  await client.query('delete from cinema.venue_contacts where venue_id = $1', [venueId])
  await client.query('delete from cinema.venue_facilities where venue_id = $1', [venueId])
  const positions = new Map<string, number>()
  for (const contact of contacts) {
    const position = positions.get(contact.kind) ?? 0
    positions.set(contact.kind, position + 1)
    await client.query(
      `insert into cinema.venue_contacts (venue_id, kind, label, value, position) values ($1, $2, $3, $4, $5)`,
      [venueId, contact.kind, contact.label, contact.value, position],
    )
  }
  const seen = new Set<string>()
  for (const facility of facilities) {
    if (seen.has(facility.slug)) continue
    seen.add(facility.slug)
    await client.query(
      `insert into cinema.facilities (slug, locale, name) values ($1, 'vi', $2) on conflict do nothing`,
      [facility.slug, facility.name],
    )
    await client.query(
      `insert into cinema.venue_facilities (venue_id, facility_slug, locale) values ($1, $2, 'vi')`,
      [venueId, facility.slug],
    )
  }
}

async function readVenueRelations(client: PoolClient, venueId: string) {
  const contacts = await client.query<AdminCinemaContact>(
    `select kind, label, value from cinema.venue_contacts where venue_id = $1 order by kind, position`,
    [venueId],
  )
  const facilities = await client.query<{ slug: string }>(
    `select distinct facility_slug as slug from cinema.venue_facilities where venue_id = $1 order by 1`,
    [venueId],
  )
  return { contacts: contacts.rows, facilitySlugs: facilities.rows.map((row) => row.slug) }
}

export async function createVenue(
  context: MutationContext,
  input: AdminCinemaVenueInputParsed,
): Promise<Result> {
  if (!(await exists(context.client, `select 1 from cinema.cities where id = $1 and status <> 'archived'`, [input.cityId]))) {
    throw new HttpError(400, 'VENUE_CITY_INVALID', 'Thành phố không tồn tại hoặc đã lưu trữ.')
  }
  const result = await context.client.query<{ id: string }>(
    `insert into cinema.venues (city_id, slug, name, address, phone, website_url)
     values ($1, $2, $3, $4, $5, $6) returning id`,
    [input.cityId, input.slug, input.name, input.address, input.phone, input.websiteUrl],
  )
  const id = result.rows[0]!.id
  await replaceVenueRelations(context.client, id, input.contacts, input.facilities)
  return { entityType: 'venues', entityId: id }
}

export async function updateVenue(
  context: MutationContext,
  id: string,
  input: AdminCinemaVenueInputParsed & { expectedUpdatedAt: string },
): Promise<Result> {
  const record = await lockRecord(context.client, 'venues', id, input.expectedUpdatedAt)
  assertEditable(record, true)
  if (record.status === 'published') {
    const current = await readVenueRelations(context.client, id)
    const sortContacts = (items: AdminCinemaContact[]) =>
      JSON.stringify(
        items
          .map((item) => [item.kind, item.label, item.value])
          .sort((left, right) => left.join('|').localeCompare(right.join('|'))),
      )
    const nextFacilities = [...new Set(input.facilities.map((item) => item.slug))].sort()
    if (
      sortContacts(current.contacts) !== sortContacts(input.contacts) ||
      JSON.stringify(current.facilitySlugs) !== JSON.stringify(nextFacilities)
    ) {
      throw conflict(
        'VENUE_RELATIONS_LOCKED',
        'Liên hệ và tiện ích chỉ có thể thay đổi khi rạp còn là bản nháp.',
      )
    }
  } else if (
    !(await exists(context.client, `select 1 from cinema.cities where id = $1 and status <> 'archived'`, [input.cityId]))
  ) {
    throw new HttpError(400, 'VENUE_CITY_INVALID', 'Thành phố không tồn tại hoặc đã lưu trữ.')
  }
  await context.client.query(
    `update cinema.venues set city_id = $2, slug = $3, name = $4, address = $5, phone = $6,
       website_url = $7, updated_at = clock_timestamp() where id = $1`,
    [id, input.cityId, input.slug, input.name, input.address, input.phone, input.websiteUrl],
  )
  if (record.status !== 'published') {
    await replaceVenueRelations(context.client, id, input.contacts, input.facilities)
  }
  return { entityType: 'venues', entityId: id }
}

async function assertNoUpcomingSessions(
  client: PoolClient,
  column: 'venue_id' | 'auditorium_id',
  id: string,
  extra = '',
  values: unknown[] = [],
): Promise<void> {
  if (
    await exists(
      client,
      `select 1 from cinema.sessions where ${column} = $1 and status = 'published'
         and sales_state <> 'cancelled' and ends_at > now() ${extra}`,
      [id, ...values],
    )
  ) {
    throw conflict(
      'CINEMA_HAS_UPCOMING_SESSIONS',
      'Còn suất chiếu sắp diễn ra đang sử dụng bản ghi này. Hãy hủy hoặc lưu trữ các suất đó trước.',
    )
  }
}

export async function commandVenue(
  context: MutationContext,
  id: string,
  command: AdminCinemaWorkflowCommand,
): Promise<Result> {
  return runWorkflow(context, 'venues', id, command, {
    beforePublish: async () => {
      if (
        !(await exists(
          context.client,
          `select 1 from cinema.venues venue join cinema.cities city on city.id = venue.city_id
           where venue.id = $1 and city.status = 'published'`,
          [id],
        ))
      ) {
        throw conflict('VENUE_CITY_UNPUBLISHED', 'Cần xuất bản thành phố trước khi xuất bản rạp.')
      }
    },
    beforeArchive: () => assertNoUpcomingSessions(context.client, 'venue_id', id),
  })
}

export async function deleteVenue(context: MutationContext, id: string, expected: string): Promise<Result> {
  return removeDraft(context, 'venues', id, expected, async () => {
    await context.client.query('delete from cinema.venue_contacts where venue_id = $1', [id])
    await context.client.query('delete from cinema.venue_facilities where venue_id = $1', [id])
  })
}

/* ------------------------------------------------------------- auditoriums */

export async function createAuditorium(
  context: MutationContext,
  venueId: string,
  input: AdminCinemaAuditoriumInput,
): Promise<Result> {
  if (!(await exists(context.client, `select 1 from cinema.venues where id = $1 and status <> 'archived'`, [venueId]))) {
    throw notFound('Không tìm thấy rạp hoặc rạp đã lưu trữ.')
  }
  const result = await context.client.query<{ id: string }>(
    `insert into cinema.auditoriums (venue_id, code, name) values ($1, $2, $3) returning id`,
    [venueId, input.code, input.name],
  )
  return { entityType: 'auditoriums', entityId: result.rows[0]!.id }
}

export async function updateAuditorium(
  context: MutationContext,
  id: string,
  input: AdminCinemaAuditoriumInput & { expectedUpdatedAt: string },
): Promise<Result> {
  const record = await lockRecord(context.client, 'auditoriums', id, input.expectedUpdatedAt)
  assertEditable(record, true)
  await context.client.query(
    `update cinema.auditoriums set code = $2, name = $3, updated_at = clock_timestamp() where id = $1`,
    [id, input.code, input.name],
  )
  return { entityType: 'auditoriums', entityId: id }
}

export async function commandAuditorium(
  context: MutationContext,
  id: string,
  command: AdminCinemaWorkflowCommand,
): Promise<Result> {
  return runWorkflow(context, 'auditoriums', id, command, {
    beforePublish: async () => {
      if (
        !(await exists(
          context.client,
          `select 1 from cinema.auditoriums auditorium join cinema.venues venue on venue.id = auditorium.venue_id
           where auditorium.id = $1 and venue.status = 'published'`,
          [id],
        ))
      ) {
        throw conflict('AUDITORIUM_VENUE_UNPUBLISHED', 'Cần xuất bản rạp trước khi xuất bản phòng chiếu.')
      }
    },
    beforeArchive: () => assertNoUpcomingSessions(context.client, 'auditorium_id', id),
  })
}

export async function deleteAuditorium(context: MutationContext, id: string, expected: string): Promise<Result> {
  return removeDraft(context, 'auditoriums', id, expected, async () => {
    // A never-published auditorium can only hold draft layouts; sessions still block via FK.
    await context.client.query('delete from cinema.auditorium_layouts where auditorium_id = $1', [id])
  })
}

/* ----------------------------------------------------------------- layouts */

function buildLayout(spec: AdminCinemaLayoutSpec) {
  const generated = generateCinemaSeatLayout(spec)
  const parsed = seatLayoutSchema.safeParse(generated.layout)
  const places = parsed.success
    ? parsed.data.groups.reduce((total, group) => total + group.places.length, 0)
    : -1
  if (!parsed.success || places !== generated.seatCount || places < 1 || places > 5000) {
    throw new HttpError(400, 'LAYOUT_INVALID', 'Sơ đồ ghế không hợp lệ.')
  }
  return generated
}

export async function createLayout(
  context: MutationContext,
  auditoriumId: string,
  spec: AdminCinemaLayoutSpec,
): Promise<Result> {
  const auditorium = await context.client.query<{ status: string }>(
    `select status from cinema.auditoriums where id = $1 for update`,
    [auditoriumId],
  )
  if (!auditorium.rows[0] || auditorium.rows[0].status === 'archived') {
    throw notFound('Không tìm thấy phòng chiếu hoặc phòng chiếu đã lưu trữ.')
  }
  const generated = buildLayout(spec)
  const result = await context.client.query<{ id: string }>(
    `insert into cinema.auditorium_layouts (auditorium_id, version, layout, seat_count)
     values ($1, (select coalesce(max(version), 0) + 1 from cinema.auditorium_layouts where auditorium_id = $1),
       $2::jsonb, $3)
     returning id`,
    [auditoriumId, JSON.stringify(generated.layout), generated.seatCount],
  )
  return { entityType: 'auditorium_layouts', entityId: result.rows[0]!.id }
}

export async function updateLayout(
  context: MutationContext,
  id: string,
  spec: AdminCinemaLayoutSpec,
  expectedUpdatedAt: string,
): Promise<Result> {
  const record = await lockRecord(context.client, 'auditorium_layouts', id, expectedUpdatedAt)
  assertEditable(record)
  const generated = buildLayout(spec)
  await context.client.query(
    `update cinema.auditorium_layouts set layout = $2::jsonb, seat_count = $3, updated_at = clock_timestamp()
     where id = $1`,
    [id, JSON.stringify(generated.layout), generated.seatCount],
  )
  return { entityType: 'auditorium_layouts', entityId: id }
}

export async function commandLayout(
  context: MutationContext,
  id: string,
  command: AdminCinemaWorkflowCommand,
): Promise<Result> {
  return runWorkflow(context, 'auditorium_layouts', id, command, {
    beforePublish: async () => {
      const row = await context.client.query<{ layout: unknown; seat_count: number; auditorium_status: string }>(
        `select layout.layout, layout.seat_count, auditorium.status as auditorium_status
         from cinema.auditorium_layouts layout
         join cinema.auditoriums auditorium on auditorium.id = layout.auditorium_id where layout.id = $1`,
        [id],
      )
      const layout = row.rows[0]
      if (!layout || layout.auditorium_status !== 'published') {
        throw conflict('LAYOUT_AUDITORIUM_UNPUBLISHED', 'Cần xuất bản phòng chiếu trước khi xuất bản sơ đồ ghế.')
      }
      const parsed = seatLayoutSchema.safeParse(layout.layout)
      const places = parsed.success
        ? parsed.data.groups.reduce((total, group) => total + group.places.length, 0)
        : -1
      if (places !== layout.seat_count) {
        throw conflict('LAYOUT_INVALID', 'Sơ đồ ghế không hợp lệ hoặc số ghế không khớp.')
      }
    },
    beforeArchive: async () => {
      const layout = await context.client.query<{ auditorium_id: string; version: number }>(
        'select auditorium_id, version from cinema.auditorium_layouts where id = $1',
        [id],
      )
      const row = layout.rows[0]!
      await assertNoUpcomingSessions(context.client, 'auditorium_id', row.auditorium_id, 'and layout_version = $2', [
        row.version,
      ])
    },
  })
}

export async function deleteLayout(context: MutationContext, id: string, expected: string): Promise<Result> {
  return removeDraft(context, 'auditorium_layouts', id, expected)
}

/* ---------------------------------------------------------------- sessions */

async function validateSession(
  client: PoolClient,
  input: AdminCinemaSessionInput,
  excludeId: string | null,
): Promise<{ venueId: string }> {
  await client.query('select pg_advisory_xact_lock(hashtextextended($1, 0))', [
    `cinema-auditorium:${input.auditoriumId}`,
  ])
  const auditorium = await client.query<{ venue_id: string; status: string }>(
    'select venue_id, status from cinema.auditoriums where id = $1',
    [input.auditoriumId],
  )
  const row = auditorium.rows[0]
  if (!row || row.status === 'archived') {
    throw new HttpError(400, 'SESSION_AUDITORIUM_INVALID', 'Phòng chiếu không tồn tại hoặc đã lưu trữ.')
  }
  if (
    !(await exists(
      client,
      `select 1 from cinema.auditorium_layouts where auditorium_id = $1 and version = $2 and status <> 'archived'`,
      [input.auditoriumId, input.layoutVersion],
    ))
  ) {
    throw new HttpError(400, 'SESSION_LAYOUT_INVALID', 'Phiên bản sơ đồ ghế không tồn tại hoặc đã lưu trữ.')
  }
  await assertNoOverlap(client, input.auditoriumId, input.startsAt, input.endsAt, excludeId)
  return { venueId: row.venue_id }
}

async function assertNoOverlap(
  client: PoolClient,
  auditoriumId: string,
  startsAt: string,
  endsAt: string,
  excludeId: string | null,
): Promise<void> {
  const overlap = await client.query<{ movie_slug: string; starts_at: Date }>(
    `select movie_slug, starts_at from cinema.sessions
     where auditorium_id = $1 and status <> 'archived' and sales_state <> 'cancelled'
       and ($4::uuid is null or id <> $4)
       and tstzrange(starts_at, ends_at) && tstzrange($2::timestamptz, $3::timestamptz)
     limit 1`,
    [auditoriumId, startsAt, endsAt, excludeId],
  )
  const clash = overlap.rows[0]
  if (clash) {
    throw conflict(
      'SESSION_OVERLAP',
      `Trùng lịch với suất "${clash.movie_slug}" lúc ${clash.starts_at.toISOString()} trong cùng phòng chiếu.`,
    )
  }
}

export async function createSession(context: MutationContext, input: AdminCinemaSessionInput): Promise<Result> {
  const { venueId } = await validateSession(context.client, input, null)
  const result = await context.client.query<{ id: string }>(
    `insert into cinema.sessions (movie_slug, venue_id, auditorium_id, layout_version, format_slug, starts_at, ends_at)
     values ($1, $2, $3, $4, $5, $6, $7) returning id`,
    [input.movieSlug, venueId, input.auditoriumId, input.layoutVersion, input.formatSlug, input.startsAt, input.endsAt],
  )
  return { entityType: 'sessions', entityId: result.rows[0]!.id }
}

export async function updateSession(
  context: MutationContext,
  id: string,
  input: AdminCinemaSessionInput,
  expectedUpdatedAt: string,
): Promise<Result> {
  const record = await lockRecord(context.client, 'sessions', id, expectedUpdatedAt)
  assertEditable(record)
  const { venueId } = await validateSession(context.client, input, id)
  await context.client.query(
    `update cinema.sessions set movie_slug = $2, venue_id = $3, auditorium_id = $4, layout_version = $5,
       format_slug = $6, starts_at = $7, ends_at = $8, updated_at = clock_timestamp() where id = $1`,
    [id, input.movieSlug, venueId, input.auditoriumId, input.layoutVersion, input.formatSlug, input.startsAt, input.endsAt],
  )
  return { entityType: 'sessions', entityId: id }
}

/**
 * A session can only be sold when at least one published price rule covers it, using the same
 * match as the price quote: venue, local weekday, format (or any format), validity dates and the
 * local start time. Without it customers could hold seats that can never be priced.
 */
async function assertSessionPriced(client: PoolClient, id: string): Promise<void> {
  const priced = await exists(
    client,
    `select 1
     from cinema.sessions session
     join cinema.venues venue on venue.id = session.venue_id
     join cinema.cities city on city.id = venue.city_id
     join cinema.pricing_rules rule on rule.venue_id = session.venue_id and rule.status = 'published'
     join cinema.ticket_classes ticket on ticket.id = rule.ticket_class_id and ticket.status = 'published'
     where session.id = $1
       and rule.day_of_week = extract(dow from session.starts_at at time zone city.timezone)::int
       and (rule.format_slug is null or rule.format_slug = session.format_slug)
       and rule.valid_from <= (session.starts_at at time zone city.timezone)::date
       and (rule.valid_until is null or rule.valid_until >= (session.starts_at at time zone city.timezone)::date)
       and rule.starts_local_time <= (session.starts_at at time zone city.timezone)::time
       and rule.ends_local_time > (session.starts_at at time zone city.timezone)::time`,
    [id],
  )
  if (!priced) {
    throw conflict(
      'SESSION_PRICE_MISSING',
      'Chưa có bảng giá vé áp dụng cho suất chiếu này (theo rạp, ngày trong tuần, khung giờ và định dạng). Hãy tạo và xuất bản giá vé trước khi mở bán.',
    )
  }
}

export async function commandSession(
  context: MutationContext,
  id: string,
  command: AdminCinemaSessionCommand,
): Promise<Result> {
  if (command.action === 'open_sales' || command.action === 'close_sales' || command.action === 'cancel') {
    const record = await lockRecord(context.client, 'sessions', id, command.expectedUpdatedAt)
    if (record.status !== 'published') {
      throw conflict('SESSION_NOT_PUBLISHED', 'Chỉ suất chiếu đã xuất bản mới có thể đổi trạng thái bán vé.')
    }
    const state = await context.client.query<{ sales_state: string; upcoming: boolean }>(
      'select sales_state, starts_at > now() as upcoming from cinema.sessions where id = $1',
      [id],
    )
    const current = state.rows[0]!
    const target =
      command.action === 'open_sales' ? 'open' : command.action === 'close_sales' ? 'closed' : 'cancelled'
    const allowed =
      (target === 'open' && current.sales_state === 'closed' && current.upcoming) ||
      (target === 'closed' && current.sales_state === 'open') ||
      (target === 'cancelled' && current.sales_state !== 'cancelled')
    if (!allowed) {
      throw conflict(
        'SESSION_SALES_TRANSITION_INVALID',
        target === 'open' && !current.upcoming
          ? 'Không thể mở bán suất chiếu đã bắt đầu.'
          : 'Không thể đổi trạng thái bán vé ở trạng thái hiện tại.',
      )
    }
    if (target === 'open') await assertSessionPriced(context.client, id)
    await context.client.query(
      `update cinema.sessions set sales_state = $2, updated_at = clock_timestamp() where id = $1`,
      [id, target],
    )
    return { entityType: 'sessions', entityId: id }
  }
  const workflow: AdminCinemaWorkflowCommand = {
    action: command.action,
    expectedUpdatedAt: command.expectedUpdatedAt,
    ...(command.reasonCode ? { reasonCode: command.reasonCode } : {}),
  }
  return runWorkflow(context, 'sessions', id, workflow, {
    beforePublish: async () => {
      const row = await context.client.query<{
        auditorium_id: string
        starts_at: Date
        ends_at: Date
        upcoming: boolean
        ready: boolean
      }>(
        `select session.auditorium_id, session.starts_at, session.ends_at, session.starts_at > now() as upcoming,
           exists (
             select 1 from cinema.venues venue
             join cinema.cities city on city.id = venue.city_id and city.status = 'published'
             join cinema.auditoriums auditorium on auditorium.venue_id = venue.id and auditorium.status = 'published'
             join cinema.auditorium_layouts layout on layout.auditorium_id = auditorium.id
               and layout.version = session.layout_version and layout.status = 'published'
             where venue.id = session.venue_id and venue.status = 'published' and auditorium.id = session.auditorium_id
           ) as ready
         from cinema.sessions session where session.id = $1`,
        [id],
      )
      const session = row.rows[0]!
      if (!session.upcoming) throw conflict('SESSION_IN_PAST', 'Chỉ xuất bản được suất chiếu trong tương lai.')
      if (!session.ready) {
        throw conflict(
          'SESSION_REFERENCES_UNPUBLISHED',
          'Thành phố, rạp, phòng chiếu và sơ đồ ghế phải được xuất bản trước.',
        )
      }
      await assertSessionPriced(context.client, id)
      await context.client.query('select pg_advisory_xact_lock(hashtextextended($1, 0))', [
        `cinema-auditorium:${session.auditorium_id}`,
      ])
      await assertNoOverlap(
        context.client,
        session.auditorium_id,
        session.starts_at.toISOString(),
        session.ends_at.toISOString(),
        id,
      )
    },
  })
}

export async function deleteSession(context: MutationContext, id: string, expected: string): Promise<Result> {
  return removeDraft(context, 'sessions', id, expected)
}

/* ---------------------------------------------------------- ticket classes */

export async function createTicketClass(
  context: MutationContext,
  input: AdminCinemaTicketClassInput,
): Promise<Result> {
  const result = await context.client.query<{ id: string }>(
    `insert into cinema.ticket_classes (slug, locale, label) values ($1, $2, $3) returning id`,
    [input.slug, input.locale, input.label],
  )
  return { entityType: 'ticket_classes', entityId: result.rows[0]!.id }
}

export async function updateTicketClass(
  context: MutationContext,
  id: string,
  input: AdminCinemaTicketClassInput & { expectedUpdatedAt: string },
): Promise<Result> {
  const record = await lockRecord(context.client, 'ticket_classes', id, input.expectedUpdatedAt)
  assertEditable(record, true)
  await context.client.query(
    `update cinema.ticket_classes set slug = $2, locale = $3, label = $4, updated_at = clock_timestamp()
     where id = $1`,
    [id, input.slug, input.locale, input.label],
  )
  return { entityType: 'ticket_classes', entityId: id }
}

export async function commandTicketClass(
  context: MutationContext,
  id: string,
  command: AdminCinemaWorkflowCommand,
): Promise<Result> {
  return runWorkflow(context, 'ticket_classes', id, command, {
    beforeArchive: async () => {
      if (
        await exists(
          context.client,
          `select 1 from cinema.pricing_rules where ticket_class_id = $1 and status = 'published'`,
          [id],
        )
      ) {
        throw conflict('TICKET_CLASS_IN_USE', 'Hạng vé còn quy tắc giá đang xuất bản. Hãy lưu trữ các quy tắc đó trước.')
      }
    },
  })
}

export async function deleteTicketClass(context: MutationContext, id: string, expected: string): Promise<Result> {
  return removeDraft(context, 'ticket_classes', id, expected)
}

/* ------------------------------------------------------------ price rules */

async function assertPriceReferences(client: PoolClient, input: AdminCinemaPriceRuleInputParsed): Promise<void> {
  if (!(await exists(client, `select 1 from cinema.venues where id = $1 and status <> 'archived'`, [input.venueId]))) {
    throw new HttpError(400, 'PRICE_VENUE_INVALID', 'Rạp không tồn tại hoặc đã lưu trữ.')
  }
  if (
    !(await exists(client, `select 1 from cinema.ticket_classes where id = $1 and status <> 'archived'`, [
      input.ticketClassId,
    ]))
  ) {
    throw new HttpError(400, 'PRICE_TICKET_CLASS_INVALID', 'Hạng vé không tồn tại hoặc đã lưu trữ.')
  }
}

const priceKeyMatch = `venue_id = $1 and ticket_class_id = $2 and format_slug is not distinct from $3
  and day_of_week = $4 and starts_local_time = $5::time`

export async function createPriceRule(
  context: MutationContext,
  input: AdminCinemaPriceRuleInputParsed,
): Promise<Result> {
  await assertPriceReferences(context.client, input)
  await context.client.query('select pg_advisory_xact_lock(hashtextextended($1, 0))', [
    `cinema-price:${input.venueId}:${input.ticketClassId}`,
  ])
  const result = await context.client.query<{ id: string }>(
    `insert into cinema.pricing_rules (version, venue_id, ticket_class_id, format_slug, day_of_week,
       starts_local_time, ends_local_time, valid_from, valid_until, priority, amount, fee_amount, currency)
     values ((select coalesce(max(version), 0) + 1 from cinema.pricing_rules where ${priceKeyMatch}),
       $1, $2, $3, $4, $5::time, $6::time, $7::date, $8::date, $9, $10, $11, $12)
     returning id`,
    [
      input.venueId,
      input.ticketClassId,
      input.formatSlug,
      input.dayOfWeek,
      input.startsLocalTime,
      input.endsLocalTime,
      input.validFrom,
      input.validUntil,
      input.priority,
      input.amount,
      input.feeAmount,
      input.currency,
    ],
  )
  return { entityType: 'pricing_rules', entityId: result.rows[0]!.id }
}

export async function updatePriceRule(
  context: MutationContext,
  id: string,
  input: AdminCinemaPriceRuleInputParsed,
  expectedUpdatedAt: string,
): Promise<Result> {
  const record = await lockRecord(context.client, 'pricing_rules', id, expectedUpdatedAt)
  assertEditable(record)
  await assertPriceReferences(context.client, input)
  await context.client.query(
    `update cinema.pricing_rules set venue_id = $2, ticket_class_id = $3, format_slug = $4, day_of_week = $5,
       starts_local_time = $6::time, ends_local_time = $7::time, valid_from = $8::date, valid_until = $9::date,
       priority = $10, amount = $11, fee_amount = $12, currency = $13, updated_at = clock_timestamp()
     where id = $1`,
    [
      id,
      input.venueId,
      input.ticketClassId,
      input.formatSlug,
      input.dayOfWeek,
      input.startsLocalTime,
      input.endsLocalTime,
      input.validFrom,
      input.validUntil,
      input.priority,
      input.amount,
      input.feeAmount,
      input.currency,
    ],
  )
  return { entityType: 'pricing_rules', entityId: id }
}

export async function commandPriceRule(
  context: MutationContext,
  id: string,
  command: AdminCinemaWorkflowCommand,
): Promise<Result> {
  return runWorkflow(context, 'pricing_rules', id, command, {
    beforePublish: async () => {
      const ready = await exists(
        context.client,
        `select 1 from cinema.pricing_rules rule
         join cinema.venues venue on venue.id = rule.venue_id and venue.status = 'published'
         join cinema.ticket_classes ticket on ticket.id = rule.ticket_class_id and ticket.status = 'published'
         where rule.id = $1`,
        [id],
      )
      if (!ready) {
        throw conflict('PRICE_REFERENCES_UNPUBLISHED', 'Rạp và hạng vé phải được xuất bản trước khi xuất bản giá.')
      }
    },
    afterPublish: async () => {
      // A newly published version supersedes older published versions of the same rule key.
      await context.client.query(
        `update cinema.pricing_rules older set status = 'archived', updated_at = clock_timestamp()
         from cinema.pricing_rules current
         where current.id = $1 and older.id <> current.id and older.status = 'published'
           and older.version < current.version and older.venue_id = current.venue_id
           and older.ticket_class_id = current.ticket_class_id
           and older.format_slug is not distinct from current.format_slug
           and older.day_of_week = current.day_of_week
           and older.starts_local_time = current.starts_local_time`,
        [id],
      )
    },
  })
}

export async function revisePriceRule(
  context: MutationContext,
  id: string,
  expectedUpdatedAt: string,
): Promise<Result> {
  const record = await lockRecord(context.client, 'pricing_rules', id, expectedUpdatedAt)
  if (record.status !== 'published' && record.status !== 'archived') {
    throw conflict('PRICE_REVISION_INVALID', 'Chỉ có thể tạo bản sửa đổi từ quy tắc giá đã xuất bản.')
  }
  const pending = await exists(
    context.client,
    `select 1 from cinema.pricing_rules newer join cinema.pricing_rules source on source.id = $1
     where newer.venue_id = source.venue_id and newer.ticket_class_id = source.ticket_class_id
       and newer.format_slug is not distinct from source.format_slug and newer.day_of_week = source.day_of_week
       and newer.starts_local_time = source.starts_local_time
       and newer.status in ('draft', 'in_review', 'changes_requested')`,
    [id],
  )
  if (pending) {
    throw conflict('PRICE_REVISION_PENDING', 'Quy tắc này đã có một bản sửa đổi đang chờ xử lý.')
  }
  const result = await context.client.query<{ id: string }>(
    `insert into cinema.pricing_rules (version, venue_id, ticket_class_id, format_slug, day_of_week,
       starts_local_time, ends_local_time, valid_from, valid_until, priority, amount, fee_amount, currency)
     select (select max(version) + 1 from cinema.pricing_rules other
             where other.venue_id = source.venue_id and other.ticket_class_id = source.ticket_class_id
               and other.format_slug is not distinct from source.format_slug
               and other.day_of_week = source.day_of_week and other.starts_local_time = source.starts_local_time),
       venue_id, ticket_class_id, format_slug, day_of_week, starts_local_time, ends_local_time,
       valid_from, valid_until, priority, amount, fee_amount, currency
     from cinema.pricing_rules source where source.id = $1
     returning id`,
    [id],
  )
  return { entityType: 'pricing_rules', entityId: result.rows[0]!.id }
}

export async function deletePriceRule(context: MutationContext, id: string, expected: string): Promise<Result> {
  return removeDraft(context, 'pricing_rules', id, expected)
}

/* ----------------------------------------------------------------- gallery */

async function lockGalleryVenue(client: PoolClient, venueId: string): Promise<void> {
  const venue = await client.query<{ status: string }>(
    'select status from cinema.venues where id = $1 for update',
    [venueId],
  )
  const status = venue.rows[0]?.status
  if (!status) throw notFound('Không tìm thấy rạp.')
  if (status === 'archived') {
    throw conflict('VENUE_ARCHIVED', 'Rạp đã lưu trữ nên không thể thay đổi thư viện ảnh.')
  }
}

export async function addGalleryImage(
  context: MutationContext,
  venueId: string,
  input: {
    objectPath: string
    mediaType: string
    altText: string
    rightsOwner: string | null
    licenseReference: string | null
  },
): Promise<Result> {
  await lockGalleryVenue(context.client, venueId)
  const inserted = await context.client.query<{ id: string }>(
    `insert into cinema.venue_media_assets
       (bucket_id, object_path, alt_text, media_type, rights_owner, license_reference)
     values ('cinema-private', $1, $2, $3, $4, $5)
     on conflict (bucket_id, object_path) do nothing returning id`,
    [input.objectPath, input.altText, input.mediaType, input.rightsOwner, input.licenseReference],
  )
  const assetId =
    inserted.rows[0]?.id ??
    (
      await context.client.query<{ id: string }>(
        `select id from cinema.venue_media_assets where bucket_id = 'cinema-private' and object_path = $1`,
        [input.objectPath],
      )
    ).rows[0]!.id
  const existing = await context.client.query<{ linked: boolean; count: number }>(
    `select bool_or(asset_id = $2) as linked, count(*)::int as count
     from cinema.venue_gallery where venue_id = $1`,
    [venueId, assetId],
  )
  if (existing.rows[0]?.linked) {
    throw conflict('GALLERY_IMAGE_EXISTS', 'Ảnh này đã có trong thư viện của rạp.')
  }
  if ((existing.rows[0]?.count ?? 0) >= 100) {
    throw conflict('GALLERY_FULL', 'Thư viện ảnh của rạp đã đủ 100 ảnh.')
  }
  await context.client.query(
    `insert into cinema.venue_gallery (venue_id, asset_id, position)
     values ($1, $2, (select coalesce(max(position) + 1, 0) from cinema.venue_gallery where venue_id = $1))`,
    [venueId, assetId],
  )
  await context.client.query('select cinema.record_venue_gallery_change($1, $2)', [venueId, 'gallery.added'])
  return { entityType: 'venues', entityId: venueId }
}

export async function updateGalleryMedia(
  context: MutationContext,
  assetId: string,
  input: {
    venueId: string
    altText: string
    rightsStatus: string
    rightsOwner: string | null
    licenseReference: string | null
    rightsStart: string | null
    rightsEnd: string | null
  },
): Promise<Result> {
  if (
    !(await exists(context.client, 'select 1 from cinema.venue_gallery where venue_id = $1 and asset_id = $2', [
      input.venueId,
      assetId,
    ]))
  ) {
    throw notFound('Ảnh không thuộc thư viện của rạp này.')
  }
  await context.client.query(
    `update cinema.venue_media_assets set alt_text = $2, rights_status = $3, rights_owner = $4,
       license_reference = $5, rights_start = $6::timestamptz, rights_end = $7::timestamptz
     where id = $1`,
    [
      assetId,
      input.altText,
      input.rightsStatus,
      input.rightsOwner,
      input.licenseReference,
      input.rightsStart,
      input.rightsEnd,
    ],
  )
  await context.client.query('select cinema.record_venue_gallery_change($1, $2)', [
    input.venueId,
    'gallery.media_updated',
  ])
  return { entityType: 'venues', entityId: input.venueId }
}

export async function reorderGallery(
  context: MutationContext,
  venueId: string,
  assetIds: string[],
): Promise<Result> {
  await lockGalleryVenue(context.client, venueId)
  const current = await context.client.query<{ asset_id: string }>(
    'select asset_id from cinema.venue_gallery where venue_id = $1 order by position',
    [venueId],
  )
  const linked = current.rows.map((row) => row.asset_id)
  if (assetIds.some((id) => !linked.includes(id))) {
    throw new HttpError(400, 'GALLERY_ORDER_INVALID', 'Danh sách ảnh không khớp với thư viện hiện tại.')
  }
  if (JSON.stringify(linked) === JSON.stringify(assetIds)) return { entityType: 'venues', entityId: venueId }
  await context.client.query('delete from cinema.venue_gallery where venue_id = $1', [venueId])
  for (const [position, assetId] of assetIds.entries()) {
    await context.client.query(
      'insert into cinema.venue_gallery (venue_id, asset_id, position) values ($1, $2, $3)',
      [venueId, assetId, position],
    )
  }
  await context.client.query('select cinema.record_venue_gallery_change($1, $2)', [
    venueId,
    assetIds.length < linked.length ? 'gallery.removed' : 'gallery.reordered',
  ])
  return { entityType: 'venues', entityId: venueId }
}
