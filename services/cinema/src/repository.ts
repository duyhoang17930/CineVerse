import { createHash } from 'node:crypto'
import type { Pool } from '@cineverse/database'
import type {
  AdminCinemaPricingQuery,
  AdminCinemaPricingSummary,
  AdminCinemaScheduleQuery,
  AdminCinemaScheduleSummary,
  AdminCinemaVenueDetail,
  AdminCinemaVenueSummary,
  AdminCinemaVenuesQuery,
} from '@cineverse/contracts'
import { HttpError } from '@cineverse/http'

export interface VenueFilters {
  citySlug?: string
  after?: string
  limit: number
}

export interface ScheduleFilters {
  date: string
  citySlug?: string
  movieSlug?: string
  venueSlug?: string
  afterStart?: string
  afterId?: string
  limit: number
}

export interface QuoteInput {
  sessionId: string
  locale: string
  tickets: Array<{ ticketClass: string; quantity: number }>
}

type StaffScheduleRow = Omit<
  AdminCinemaScheduleSummary,
  'startsAt' | 'endsAt' | 'publishedAt' | 'createdAt' | 'updatedAt'
> & {
  startsAt: Date
  endsAt: Date
  publishedAt: Date | null
  createdAt: Date
  updatedAt: Date
}

export async function listStaffVenues(
  pool: Pool,
  filters: AdminCinemaVenuesQuery,
): Promise<AdminCinemaVenueSummary[]> {
  const result = await pool.query<AdminCinemaVenueSummary>(
    `select venue.id, venue.slug, venue.name, city.slug as "citySlug", city.name as "cityName",
       venue.status, venue.updated_at::text as "updatedAt"
     from cinema.venues venue
     join cinema.cities city on city.id = venue.city_id
     where ($1::text is null or city.slug = $1)
       and ($2::text is null or venue.status = $2)
       and ($3::text is null or strpos(lower(venue.name), lower($3)) > 0
         or strpos(lower(venue.slug), lower($3)) > 0 or strpos(lower(city.name), lower($3)) > 0)
       and ($4::uuid is null or venue.id < $4)
     order by venue.id desc limit $5`,
    [
      filters.citySlug ?? null,
      filters.status ?? null,
      filters.q ?? null,
      filters.cursor ?? null,
      filters.limit + 1,
    ],
  )
  return result.rows
}

export async function getStaffVenueById(
  pool: Pool,
  venueId: string,
): Promise<AdminCinemaVenueDetail | null> {
  const selected = await pool.query<{
    id: string
    slug: string
    name: string
    citySlug: string
    cityName: string
    status: AdminCinemaVenueDetail['status']
    updatedAt: string
    address: string
    phone: string | null
    websiteUrl: string | null
    sourceOwner: string | null
    sourceReference: string | null
    publishedAt: string | null
    createdAt: string
    cityTimezone: string
    cityCountryCode: string
    cityStatus: AdminCinemaVenueDetail['status']
  }>(
    `select venue.id, venue.slug, venue.name, venue.status,
       venue.updated_at::text as "updatedAt", venue.address, venue.phone,
       venue.website_url as "websiteUrl", venue.source_owner as "sourceOwner",
       venue.source_reference as "sourceReference", venue.published_at::text as "publishedAt",
       venue.created_at::text as "createdAt", city.slug as "citySlug", city.name as "cityName",
       city.timezone as "cityTimezone", city.country_code as "cityCountryCode", city.status as "cityStatus"
     from cinema.venues venue
     join cinema.cities city on city.id = venue.city_id
     where venue.id = $1 limit 1`,
    [venueId],
  )
  const venue = selected.rows[0]
  if (!venue) return null

  const [contacts, facilities, auditoriums] = await Promise.all([
    pool.query<AdminCinemaVenueDetail['contacts'][number]>(
      `select kind, label, value from cinema.venue_contacts
       where venue_id = $1 order by position, id limit 100`,
      [venueId],
    ),
    pool.query<AdminCinemaVenueDetail['facilities'][number]>(
      `select distinct on (facility.slug) facility.slug, facility.name
       from cinema.venue_facilities relation
       join cinema.facilities facility on facility.slug = relation.facility_slug
         and facility.locale = relation.locale
       where relation.venue_id = $1 and facility.locale = any($2::text[])
       order by facility.slug, (facility.locale = 'vi') desc, facility.name limit 200`,
      [venueId, ['vi', 'en']],
    ),
    pool.query<{
      id: string
      code: string
      name: string
      status: AdminCinemaVenueDetail['status']
      sourceOwner: string | null
      sourceReference: string | null
      publishedAt: string | null
      layouts: AdminCinemaVenueDetail['auditoriums'][number]['layouts']
    }>(
      `select auditorium.id, auditorium.code, auditorium.name, auditorium.status,
         auditorium.source_owner as "sourceOwner", auditorium.source_reference as "sourceReference",
         auditorium.published_at::text as "publishedAt",
         layout_versions.layouts
       from cinema.auditoriums auditorium
       left join lateral (
         select coalesce(jsonb_agg(jsonb_build_object(
             'version', layout.version, 'status', layout.status, 'seatCount', layout.seat_count,
             'sourceOwner', layout.source_owner, 'sourceReference', layout.source_reference,
             'publishedAt', layout.published_at::text, 'createdAt', layout.created_at::text
           ) order by layout.version desc), '[]'::jsonb) as layouts
         from (
           select * from cinema.auditorium_layouts
           where auditorium_id = auditorium.id order by version desc limit 100
         ) layout
       ) layout_versions on true
       where auditorium.venue_id = $1 order by auditorium.code limit 200`,
      [venueId],
    ),
  ])

  return {
    id: venue.id,
    slug: venue.slug,
    name: venue.name,
    citySlug: venue.citySlug,
    cityName: venue.cityName,
    status: venue.status,
    updatedAt: venue.updatedAt,
    address: venue.address,
    phone: venue.phone,
    websiteUrl: venue.websiteUrl,
    sourceOwner: venue.sourceOwner,
    sourceReference: venue.sourceReference,
    publishedAt: venue.publishedAt,
    createdAt: venue.createdAt,
    city: {
      timezone: venue.cityTimezone,
      countryCode: venue.cityCountryCode,
      status: venue.cityStatus,
    },
    contacts: contacts.rows,
    facilities: facilities.rows,
    auditoriums: auditoriums.rows,
  }
}

export async function listStaffSchedules(
  pool: Pool,
  filters: AdminCinemaScheduleQuery,
  after?: { startsAt: string; id: string },
): Promise<AdminCinemaScheduleSummary[]> {
  const result = await pool.query<StaffScheduleRow>(
    `select session.id, session.version, session.movie_slug as "movieSlug",
       venue.slug as "venueSlug", venue.name as "venueName", city.slug as "citySlug",
       city.name as "cityName", city.timezone, session.auditorium_id as "auditoriumId",
       auditorium.code as "auditoriumCode", session.format_slug as "formatSlug",
       session.layout_version as "layoutVersion", session.starts_at as "startsAt",
       session.ends_at as "endsAt", session.status, session.sales_state as "salesState",
       session.source_owner as "sourceOwner", session.source_reference as "sourceReference",
       session.published_at as "publishedAt", session.created_at as "createdAt",
       session.updated_at as "updatedAt"
     from cinema.sessions session
     join cinema.venues venue on venue.id = session.venue_id
     join cinema.cities city on city.id = venue.city_id
     join cinema.auditoriums auditorium on auditorium.id = session.auditorium_id
       and auditorium.venue_id = venue.id
     where (session.starts_at at time zone city.timezone)::date = $1::date
       and ($2::text is null or city.slug = $2)
       and ($3::text is null or venue.slug = $3)
       and ($4::text is null or session.movie_slug = $4)
       and ($5::text is null or session.status = $5)
       and ($6::text is null or session.sales_state = $6)
       and ($7::timestamptz is null or (session.starts_at, session.id) > ($7, $8::uuid))
     order by session.starts_at, session.id limit $9`,
    [
      filters.date,
      filters.citySlug ?? null,
      filters.venueSlug ?? null,
      filters.movieSlug ?? null,
      filters.status ?? null,
      filters.salesState ?? null,
      after?.startsAt ?? null,
      after?.id ?? null,
      filters.limit + 1,
    ],
  )
  return result.rows.map(toStaffScheduleSummary)
}

export async function getStaffScheduleById(
  pool: Pool,
  scheduleId: string,
): Promise<AdminCinemaScheduleSummary | null> {
  const result = await pool.query<StaffScheduleRow>(
    `select session.id, session.version, session.movie_slug as "movieSlug",
       venue.slug as "venueSlug", venue.name as "venueName", city.slug as "citySlug",
       city.name as "cityName", city.timezone, session.auditorium_id as "auditoriumId",
       auditorium.code as "auditoriumCode", session.format_slug as "formatSlug",
       session.layout_version as "layoutVersion", session.starts_at as "startsAt",
       session.ends_at as "endsAt", session.status, session.sales_state as "salesState",
       session.source_owner as "sourceOwner", session.source_reference as "sourceReference",
       session.published_at as "publishedAt", session.created_at as "createdAt",
       session.updated_at as "updatedAt"
     from cinema.sessions session
     join cinema.venues venue on venue.id = session.venue_id
     join cinema.cities city on city.id = venue.city_id
     join cinema.auditoriums auditorium on auditorium.id = session.auditorium_id
       and auditorium.venue_id = venue.id
     where session.id = $1 limit 1`,
    [scheduleId],
  )
  const schedule = result.rows[0]
  return schedule ? toStaffScheduleSummary(schedule) : null
}

function toStaffScheduleSummary(row: StaffScheduleRow): AdminCinemaScheduleSummary {
  return {
    ...row,
    startsAt: row.startsAt.toISOString(),
    endsAt: row.endsAt.toISOString(),
    publishedAt: row.publishedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

export async function listStaffPricingRules(
  pool: Pool,
  filters: AdminCinemaPricingQuery,
): Promise<AdminCinemaPricingSummary[]> {
  const result = await pool.query<AdminCinemaPricingSummary>(
    `select rule.id, rule.version, venue.slug as "venueSlug", venue.name as "venueName",
       ticket.slug as "ticketClassSlug", ticket.label as "ticketClassLabel",
       rule.format_slug as "formatSlug", rule.day_of_week as "dayOfWeek",
       to_char(rule.starts_local_time, 'HH24:MI:SS') as "startsLocalTime",
       to_char(rule.ends_local_time, 'HH24:MI:SS') as "endsLocalTime",
       rule.valid_from::text as "validFrom", rule.valid_until::text as "validUntil",
       rule.priority, rule.amount::text as amount, rule.fee_amount::text as "feeAmount",
       rule.currency, rule.status, rule.source_owner as "sourceOwner",
       rule.source_reference as "sourceReference", rule.published_at::text as "publishedAt",
       rule.created_at::text as "createdAt"
     from cinema.pricing_rules rule
     join cinema.venues venue on venue.id = rule.venue_id
     join cinema.ticket_classes ticket on ticket.id = rule.ticket_class_id
     where ($1::text is null or venue.slug = $1)
       and ($2::text is null or rule.status = $2)
       and ($3::text is null or strpos(lower(ticket.label), lower($3)) > 0
         or strpos(lower(ticket.slug), lower($3)) > 0 or strpos(lower(venue.name), lower($3)) > 0)
       and ($4::uuid is null or rule.id < $4)
     order by rule.id desc limit $5`,
    [
      filters.venueSlug ?? null,
      filters.status ?? null,
      filters.q ?? null,
      filters.cursor ?? null,
      filters.limit + 1,
    ],
  )
  return result.rows
}

interface VenueRow {
  id: string
  slug: string
  name: string
  city_slug: string
  city_name: string
  timezone: string
  address: string
  phone: string | null
  website_url: string | null
  facilities: Array<{ slug: string; name: string }>
  contacts: Array<{ kind: string; label: string; value: string }>
  auditoriums: Array<{
    id: string
    code: string
    name: string
    layoutVersion: number | null
    seatCount: number | null
  }>
  gallery: Array<{ bucket_id: string; object_path: string; alt_text: string }>
}

interface ScheduleRow {
  id: string
  version: number
  movie_slug: string
  venue_slug: string
  venue_name: string
  city_slug: string
  city_name: string
  auditorium_id: string
  auditorium_code: string
  format_slug: string
  local_date: string
  local_time: string
  starts_at: Date
  ends_at: Date
  layout_version: number
}

interface QuoteRow {
  id: string
  idempotency_key: string
  request_fingerprint: string
  session_id: string
  session_version: number
  price_versions: Array<{ ruleId: string; version: number }>
  lines: Array<Record<string, unknown>>
  total_amount: string
  currency: string
  expires_at: Date
  created_at: Date
}

interface PriceRuleRow {
  rule_id: string
  rule_version: number
  ticket_class_slug: string
  ticket_class_locale: string
  label: string
  amount: string
  fee_amount: string
  currency: string
  format_specific: boolean
  locale_specific: boolean
  priority: number
}

export async function readCinemaRevision(pool: Pool): Promise<number> {
  const result = await pool.query<{ revision: string }>(
    'select revision::text as revision from cinema.publication_revision where singleton',
  )
  const revision = Number(result.rows[0]?.revision)
  if (!Number.isSafeInteger(revision) || revision < 1)
    throw new Error('Cinema revision is unavailable')
  return revision
}

export async function listCities(pool: Pool, after: string | undefined, limit: number) {
  const result = await pool.query<{ slug: string; name: string; country_code: string }>(
    `select city.slug, city.name, city.country_code
     from cinema.cities city
     where city.status = 'published'
       and exists (
         select 1 from cinema.venues venue
         where venue.city_id = city.id and venue.status = 'published'
       )
       and ($1::text is null or city.slug > $1)
     order by city.slug
     limit $2`,
    [after ?? null, limit],
  )
  return result.rows
}

export async function listVenues(pool: Pool, filters: VenueFilters) {
  const result = await pool.query<{
    slug: string
    name: string
    city_slug: string
    city_name: string
  }>(
    `select venue.slug, venue.name, city.slug as city_slug, city.name as city_name
     from cinema.venues venue
     join cinema.cities city on city.id = venue.city_id and city.status = 'published'
     where venue.status = 'published'
       and ($1::text is null or city.slug = $1)
       and ($2::text is null or venue.slug > $2)
     order by venue.slug
     limit $3`,
    [filters.citySlug ?? null, filters.after ?? null, filters.limit],
  )
  return result.rows
}

export async function getVenueBySlug(
  pool: Pool,
  slug: string,
  locale: string,
): Promise<VenueRow | null> {
  const result = await pool.query<VenueRow>(
    `select
       venue.id, venue.slug, venue.name, city.slug as city_slug, city.name as city_name,
       city.timezone, venue.address, venue.phone, venue.website_url,
       (
         select coalesce(jsonb_agg(jsonb_build_object('slug', facility.slug, 'name', facility.name) order by facility.name), '[]'::jsonb)
         from (
           select distinct on (fac.slug) fac.slug, fac.name
           from cinema.venue_facilities relation
           join cinema.facilities fac on fac.slug = relation.facility_slug and fac.locale = relation.locale
           where relation.venue_id = venue.id and fac.locale = any($2::text[])
           order by fac.slug, (fac.locale = $3) desc
         ) facility
       ) as facilities,
       (
         select coalesce(jsonb_agg(jsonb_build_object('kind', contact.kind, 'label', contact.label, 'value', contact.value) order by contact.position), '[]'::jsonb)
         from cinema.venue_contacts contact where contact.venue_id = venue.id
       ) as contacts,
       (
         select coalesce(jsonb_agg(jsonb_build_object(
           'id', auditorium.id, 'code', auditorium.code, 'name', auditorium.name,
           'layoutVersion', layout.version, 'seatCount', layout.seat_count
         ) order by auditorium.code), '[]'::jsonb)
         from cinema.auditoriums auditorium
         left join lateral (
           select version, seat_count from cinema.auditorium_layouts
           where auditorium_id = auditorium.id and status = 'published'
           order by version desc limit 1
         ) layout on true
         where auditorium.venue_id = venue.id and auditorium.status = 'published'
       ) as auditoriums,
       (
         select coalesce(jsonb_agg(jsonb_build_object(
           'bucket_id', asset.bucket_id, 'object_path', asset.object_path, 'alt_text', asset.alt_text
         ) order by gallery.position), '[]'::jsonb)
         from cinema.venue_gallery gallery
         join cinema.venue_media_assets asset on asset.id = gallery.asset_id
         where gallery.venue_id = venue.id and asset.bucket_id = 'cinema-private'
           and asset.rights_status = 'approved'
           and (asset.rights_start is null or asset.rights_start <= now())
           and (asset.rights_end is null or asset.rights_end > now())
       ) as gallery
     from cinema.venues venue
     join cinema.cities city on city.id = venue.city_id and city.status = 'published'
     where venue.slug = $1 and venue.status = 'published'
     limit 1`,
    [slug, [...new Set([locale, 'vi'])], locale],
  )
  return result.rows[0] ?? null
}

/**
 * What can still be booked for the given filters: venue-local dates, venue slugs and movie slugs
 * that have at least one open, published, future session. Powers the step-by-step pickers.
 */
export async function listScheduleAvailability(
  pool: Pool,
  filters: { citySlug?: string; movieSlug?: string; venueSlug?: string; date?: string },
): Promise<{ dates: string[]; venues: string[]; movies: string[] }> {
  const result = await pool.query<{
    dates: string[] | null
    venues: string[] | null
    movies: string[] | null
  }>(
    `with open_sessions as (
       select to_char(session.starts_at at time zone city.timezone, 'YYYY-MM-DD') as local_date,
         venue.slug as venue_slug, session.movie_slug
       from cinema.sessions session
       join cinema.venues venue on venue.id = session.venue_id and venue.status = 'published'
       join cinema.cities city on city.id = venue.city_id and city.status = 'published'
       join cinema.auditoriums auditorium on auditorium.id = session.auditorium_id
         and auditorium.venue_id = venue.id and auditorium.status = 'published'
       where session.status = 'published' and session.sales_state = 'open'
         and session.starts_at > now()
         and ($1::text is null or city.slug = $1)
         and ($2::text is null or session.movie_slug = $2)
         and ($3::text is null or venue.slug = $3)
         and ($4::date is null or (session.starts_at at time zone city.timezone)::date = $4::date)
     )
     select
       (select array_agg(local_date order by local_date) from (select distinct local_date from open_sessions) d) as dates,
       (select array_agg(venue_slug order by venue_slug) from (select distinct venue_slug from open_sessions) v) as venues,
       (select array_agg(movie_slug order by movie_slug) from (select distinct movie_slug from open_sessions) m) as movies`,
    [
      filters.citySlug ?? null,
      filters.movieSlug ?? null,
      filters.venueSlug ?? null,
      filters.date ?? null,
    ],
  )
  const row = result.rows[0]
  return {
    dates: (row?.dates ?? []).slice(0, 120),
    venues: row?.venues ?? [],
    movies: row?.movies ?? [],
  }
}

export async function listSchedules(pool: Pool, filters: ScheduleFilters): Promise<ScheduleRow[]> {
  const result = await pool.query<ScheduleRow>(
    `
      with published as (
        select distinct on (session.venue_id, session.auditorium_id, session.starts_at)
          session.*, venue.slug as venue_slug, venue.name as venue_name,
          city.slug as city_slug, city.name as city_name, city.timezone,
          auditorium.code as auditorium_code
        from cinema.sessions session
        join cinema.venues venue on venue.id = session.venue_id and venue.status = 'published'
        join cinema.cities city on city.id = venue.city_id and city.status = 'published'
        join cinema.auditoriums auditorium on auditorium.id = session.auditorium_id
          and auditorium.venue_id = venue.id and auditorium.status = 'published'
        where session.status = 'published'
          and session.sales_state = 'open'
          and session.starts_at > now()
          and (session.starts_at at time zone city.timezone)::date = $1::date
          -- Index-friendly bound that covers every timezone; the exact local-date test is above.
          and session.starts_at >= $1::date - interval '1 day'
          and session.starts_at < $1::date + interval '2 days'
          and ($2::text is null or city.slug = $2)
          and ($3::text is null or session.movie_slug = $3)
          and ($4::text is null or venue.slug = $4)
        order by session.venue_id, session.auditorium_id, session.starts_at,
          session.version desc, session.published_at desc
      )
      select published.id, published.version, published.movie_slug, published.venue_slug,
        published.venue_name, published.city_slug, published.city_name,
        published.auditorium_id, published.auditorium_code, published.format_slug,
        to_char(published.starts_at at time zone published.timezone, 'YYYY-MM-DD') as local_date,
        to_char(published.starts_at at time zone published.timezone, 'HH24:MI') as local_time,
        published.starts_at, published.ends_at, published.layout_version
      from published
      where ($5::timestamptz is null or (published.starts_at, published.id) > ($5::timestamptz, $6::uuid))
      order by published.starts_at, published.id
      limit $7
    `,
    [
      filters.date,
      filters.citySlug ?? null,
      filters.movieSlug ?? null,
      filters.venueSlug ?? null,
      filters.afterStart ?? null,
      filters.afterId ?? null,
      filters.limit,
    ],
  )
  return result.rows
}

export async function getSessionById(pool: Pool, sessionId: string) {
  const result = await pool.query<ScheduleRow & { sales_state: string }>(
    `select session.id, session.version, session.movie_slug, venue.slug as venue_slug,
       venue.name as venue_name, city.slug as city_slug, city.name as city_name,
       session.auditorium_id, auditorium.code as auditorium_code, session.format_slug,
       to_char(session.starts_at at time zone city.timezone, 'YYYY-MM-DD') as local_date,
       to_char(session.starts_at at time zone city.timezone, 'HH24:MI') as local_time,
       session.starts_at, session.ends_at, session.layout_version, session.sales_state
     from cinema.sessions session
     join cinema.venues venue on venue.id = session.venue_id and venue.status = 'published'
     join cinema.cities city on city.id = venue.city_id and city.status = 'published'
     join cinema.auditoriums auditorium on auditorium.id = session.auditorium_id and auditorium.status = 'published'
     where session.id = $1 and session.status = 'published'
     limit 1`,
    [sessionId],
  )
  return result.rows[0] ?? null
}

/** Sessions named on existing orders: includes started, closed and archived ones. */
export async function listSessionSummaries(pool: Pool, sessionIds: string[]) {
  const result = await pool.query<ScheduleRow>(
    `select session.id, session.version, session.movie_slug, venue.slug as venue_slug,
       venue.name as venue_name, city.slug as city_slug, city.name as city_name,
       session.auditorium_id, auditorium.code as auditorium_code, session.format_slug,
       to_char(session.starts_at at time zone city.timezone, 'YYYY-MM-DD') as local_date,
       to_char(session.starts_at at time zone city.timezone, 'HH24:MI') as local_time,
       session.starts_at, session.ends_at, session.layout_version
     from cinema.sessions session
     join cinema.venues venue on venue.id = session.venue_id
     join cinema.cities city on city.id = venue.city_id
     join cinema.auditoriums auditorium on auditorium.id = session.auditorium_id
     where session.id = any($1::uuid[]) and session.status in ('published', 'archived')`,
    [sessionIds],
  )
  return result.rows
}

export async function getSessionLayout(pool: Pool, sessionId: string) {
  const result = await pool.query<{
    session_id: string
    session_version: number
    layout_version: number
    seat_count: number
    layout: unknown
  }>(
    `select session.id as session_id, session.version as session_version,
       layout.version as layout_version, layout.seat_count, layout.layout
     from cinema.sessions session
     join cinema.venues venue on venue.id = session.venue_id and venue.status = 'published'
     join cinema.cities city on city.id = venue.city_id and city.status = 'published'
     join cinema.auditoriums auditorium on auditorium.id = session.auditorium_id
       and auditorium.status = 'published'
     join cinema.auditorium_layouts layout on layout.auditorium_id = auditorium.id
       and layout.version = session.layout_version and layout.status = 'published'
     where session.id = $1 and session.status = 'published'
       and session.sales_state = 'open' and session.starts_at > now()
     limit 1`,
    [sessionId],
  )
  return result.rows[0] ?? null
}

export async function createTicketQuote(pool: Pool, input: QuoteInput, idempotencyKey: string) {
  const normalizedTickets = [...input.tickets].sort((a, b) =>
    a.ticketClass.localeCompare(b.ticketClass),
  )
  const fingerprint = createHash('sha256')
    .update(
      JSON.stringify({
        sessionId: input.sessionId,
        locale: input.locale,
        tickets: normalizedTickets,
      }),
    )
    .digest('hex')
  const client = await pool.connect()

  try {
    await client.query('begin')
    await client.query('select pg_advisory_xact_lock(hashtextextended($1, 0))', [idempotencyKey])
    const existing = await client.query<QuoteRow>(
      `select * from cinema.price_quotes where idempotency_key = $1`,
      [idempotencyKey],
    )
    if (existing.rows[0]) {
      const quote = existing.rows[0]
      if (quote.request_fingerprint !== fingerprint) {
        throw new HttpError(
          409,
          'IDEMPOTENCY_CONFLICT',
          'This idempotency key was used for a different quote.',
        )
      }
      if (new Date(quote.expires_at).getTime() <= Date.now()) {
        throw new HttpError(
          409,
          'IDEMPOTENCY_KEY_EXPIRED',
          'Request a new quote with a new idempotency key.',
        )
      }
      await client.query('commit')
      return toQuoteResponse(quote)
    }

    const session = await client.query<{
      id: string
      version: number
      venue_id: string
      format_slug: string
      timezone: string
      starts_at: Date
      sales_state: string
      local_date: string
      day_of_week: number
      local_time: string
    }>(
      `select session.id, session.version, session.venue_id, session.format_slug,
         session.starts_at, session.sales_state, city.timezone,
         (session.starts_at at time zone city.timezone)::date::text as local_date,
         extract(dow from session.starts_at at time zone city.timezone)::int as day_of_week,
         to_char(session.starts_at at time zone city.timezone, 'HH24:MI:SS') as local_time
       from cinema.sessions session
       join cinema.venues venue on venue.id = session.venue_id and venue.status = 'published'
       join cinema.cities city on city.id = venue.city_id and city.status = 'published'
       join cinema.auditoriums auditorium on auditorium.id = session.auditorium_id
         and auditorium.status = 'published'
       join cinema.auditorium_layouts layout on layout.auditorium_id = auditorium.id
         and layout.version = session.layout_version and layout.status = 'published'
       where session.id = $1 and session.status = 'published'
         and session.sales_state = 'open' and session.starts_at > now()
       limit 1`,
      [input.sessionId],
    )
    const sessionRow = session.rows[0]
    if (!sessionRow) {
      throw new HttpError(
        409,
        'SESSION_UNAVAILABLE',
        'This session is not available for a price quote.',
      )
    }

    const requestedClasses = normalizedTickets.map((ticket) => ticket.ticketClass)
    const rules = await client.query<PriceRuleRow>(
      `select rule.id as rule_id, rule.version as rule_version,
         ticket.slug as ticket_class_slug, ticket.locale as ticket_class_locale,
         ticket.label, rule.amount::text as amount, rule.fee_amount::text as fee_amount,
         rule.currency::text as currency,
         (rule.format_slug is not null) as format_specific,
         (ticket.locale = $7) as locale_specific,
         rule.priority
       from cinema.pricing_rules rule
       join cinema.ticket_classes ticket on ticket.id = rule.ticket_class_id
       where rule.venue_id = $1
         and ticket.slug = any($2::text[])
         and ticket.locale = any($3::text[])
         and rule.status = 'published' and ticket.status = 'published'
         and rule.day_of_week = $4
         and (rule.format_slug is null or rule.format_slug = $5)
         and rule.valid_from <= $6::date
         and (rule.valid_until is null or rule.valid_until >= $6::date)
         and rule.starts_local_time <= $8::time
         and rule.ends_local_time > $8::time
       order by ticket.slug, (ticket.locale = $7) desc,
         (rule.format_slug is not null) desc, rule.priority desc, rule.version desc, rule.id`,
      [
        sessionRow.venue_id,
        requestedClasses,
        [...new Set([input.locale, 'vi'])],
        sessionRow.day_of_week,
        sessionRow.format_slug,
        sessionRow.local_date,
        input.locale,
        sessionRow.local_time,
      ],
    )

    const quoteLines: Array<Record<string, unknown>> = []
    const priceVersions: Array<{ ruleId: string; version: number }> = []
    let currency: string | undefined
    let total = 0n

    for (const requested of normalizedTickets) {
      const candidates = rules.rows.filter(
        (rule) => rule.ticket_class_slug === requested.ticketClass,
      )
      const selected = candidates[0]
      if (!selected) {
        throw new HttpError(
          409,
          'PRICE_UNAVAILABLE',
          'An approved price is not available for this ticket class.',
        )
      }
      const second = candidates[1]
      if (
        second &&
        second.locale_specific === selected.locale_specific &&
        second.format_specific === selected.format_specific &&
        second.priority === selected.priority &&
        second.rule_version === selected.rule_version
      ) {
        throw new HttpError(
          409,
          'PRICE_AMBIGUOUS',
          'More than one approved price matches this ticket class.',
        )
      }
      if (currency && currency !== selected.currency) {
        throw new HttpError(409, 'CURRENCY_MISMATCH', 'Ticket prices use different currencies.')
      }
      currency = selected.currency
      const unitAmount = BigInt(selected.amount)
      const unitFee = BigInt(selected.fee_amount)
      const lineTotal = (unitAmount + unitFee) * BigInt(requested.quantity)
      total += lineTotal
      quoteLines.push({
        ticketClass: selected.ticket_class_slug,
        label: selected.label,
        quantity: requested.quantity,
        unitAmount: Number(unitAmount),
        unitFee: Number(unitFee),
        totalAmount: Number(lineTotal),
        currency: selected.currency,
      })
      priceVersions.push({ ruleId: selected.rule_id, version: selected.rule_version })
    }

    if (!Number.isSafeInteger(Number(total)) || !currency) {
      throw new HttpError(
        409,
        'PRICE_INVALID',
        'The approved ticket price is outside the supported range.',
      )
    }
    const expiresAt = new Date(Date.now() + 120_000)
    const inserted = await client.query<QuoteRow>(
      `insert into cinema.price_quotes (
         idempotency_key, request_fingerprint, session_id, session_version,
         price_versions, lines, total_amount, currency, expires_at
       ) values ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7, $8, $9)
       returning *`,
      [
        idempotencyKey,
        fingerprint,
        sessionRow.id,
        sessionRow.version,
        JSON.stringify(priceVersions),
        JSON.stringify(quoteLines),
        total.toString(),
        currency,
        expiresAt,
      ],
    )
    await client.query('commit')
    return toQuoteResponse(inserted.rows[0]!)
  } catch (error) {
    await client.query('rollback')
    throw error
  } finally {
    client.release()
  }
}

export async function getQuoteById(pool: Pool, id: string) {
  const result = await pool.query<QuoteRow>(
    `select * from cinema.price_quotes where id = $1 and expires_at > now()`,
    [id],
  )
  if (result.rows[0]) return toQuoteResponse(result.rows[0])
  const expired = await pool.query('select 1 from cinema.price_quotes where id = $1', [id])
  if (expired.rowCount) throw new HttpError(410, 'QUOTE_EXPIRED', 'This price quote has expired.')
  return null
}

export function toVenueDetail(venue: VenueRow, signedUrls: Map<string, string>) {
  return {
    slug: venue.slug,
    name: venue.name,
    city: { slug: venue.city_slug, name: venue.city_name },
    timezone: venue.timezone,
    address: venue.address,
    phone: venue.phone,
    websiteUrl: venue.website_url,
    facilities: venue.facilities,
    contacts: venue.contacts,
    auditoriums: venue.auditoriums,
    gallery: venue.gallery.flatMap((asset) => {
      const url = signedUrls.get(asset.object_path)
      return url ? [{ url, alt: asset.alt_text }] : []
    }),
  }
}

export function toSchedule(row: ScheduleRow) {
  return {
    id: row.id,
    version: row.version,
    movieId: row.movie_slug,
    cinemaId: row.venue_slug,
    cinemaName: row.venue_name,
    city: { slug: row.city_slug, name: row.city_name },
    date: row.local_date,
    time: row.local_time,
    startsAt: row.starts_at.toISOString(),
    endsAt: row.ends_at.toISOString(),
    format: row.format_slug,
    auditoriumId: row.auditorium_code,
    layoutVersion: row.layout_version,
  }
}

function toQuoteResponse(quote: QuoteRow) {
  return {
    id: quote.id,
    sessionId: quote.session_id,
    sessionVersion: quote.session_version,
    priceVersions: quote.price_versions,
    lines: quote.lines,
    totalAmount: Number(quote.total_amount),
    currency: quote.currency.trim(),
    expiresAt: new Date(quote.expires_at).toISOString(),
  }
}
