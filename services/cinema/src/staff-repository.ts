import type { Pool } from '@cineverse/database'
import type {
  AdminCinemaAuditEvent,
  AdminCinemaAuditorium,
  AdminCinemaCity,
  AdminCinemaCityQuery,
  AdminCinemaEntity,
  AdminCinemaFacility,
  AdminCinemaGalleryImage,
  AdminCinemaLayoutDetail,
  AdminCinemaOverview,
  AdminCinemaPriceRule,
  AdminCinemaPriceRuleQuery,
  AdminCinemaSession,
  AdminCinemaSessionQuery,
  AdminCinemaStatusCounts,
  AdminCinemaTicketClass,
  AdminCinemaTicketClassQuery,
  AdminCinemaVenueManage,
} from '@cineverse/contracts'

/** ISO-8601 UTC text with millisecond precision (matches the optimistic-lock comparison). */
export function iso(column: string): string {
  return `to_char(${column} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`
}

/* ------------------------------------------------------------------ cities */

const citySelect = `select city.id, city.slug, city.name, city.timezone, city.country_code as "countryCode",
    city.status, (select count(*)::int from cinema.venues venue where venue.city_id = city.id) as "venueCount",
    ${iso('city.published_at')} as "publishedAt", ${iso('city.created_at')} as "createdAt",
    ${iso('city.updated_at')} as "updatedAt"
  from cinema.cities city`

export async function listStaffCities(
  pool: Pool,
  query: AdminCinemaCityQuery,
): Promise<AdminCinemaCity[]> {
  const result = await pool.query<AdminCinemaCity>(
    `${citySelect}
     where ($1::text is null or city.status = $1)
       and ($2::text is null or strpos(lower(city.name), lower($2)) > 0 or strpos(city.slug, lower($2)) > 0)
       and ($3::uuid is null or city.id < $3)
     order by city.id desc limit $4`,
    [query.status ?? null, query.q ?? null, query.cursor ?? null, query.limit + 1],
  )
  return result.rows
}

export async function getStaffCity(pool: Pool, id: string): Promise<AdminCinemaCity | null> {
  const result = await pool.query<AdminCinemaCity>(`${citySelect} where city.id = $1`, [id])
  return result.rows[0] ?? null
}

/* ------------------------------------------------------------------ venues */

export async function listStaffFacilities(pool: Pool): Promise<AdminCinemaFacility[]> {
  const result = await pool.query<AdminCinemaFacility>(
    `select distinct on (slug) slug, name from cinema.facilities
     order by slug, (locale = 'vi') desc limit 500`,
  )
  return result.rows
}

export async function getStaffVenueManage(
  pool: Pool,
  id: string,
  signer?: (objectPath: string) => string | null,
): Promise<AdminCinemaVenueManage | null> {
  const venueResult = await pool.query<
    Omit<AdminCinemaVenueManage, 'contacts' | 'facilities' | 'auditoriums'>
  >(
    `select venue.id, venue.slug, venue.name, city.id as "cityId", city.slug as "citySlug",
       city.name as "cityName", city.status as "cityStatus", city.timezone, venue.address,
       venue.phone, venue.website_url as "websiteUrl", venue.status,
       ${iso('venue.published_at')} as "publishedAt", ${iso('venue.created_at')} as "createdAt",
       ${iso('venue.updated_at')} as "updatedAt",
       (select count(*)::int from cinema.sessions session
         where session.venue_id = venue.id and session.starts_at > now()
           and session.status <> 'archived' and session.sales_state <> 'cancelled') as "upcomingSessionCount"
     from cinema.venues venue join cinema.cities city on city.id = venue.city_id
     where venue.id = $1`,
    [id],
  )
  const venue = venueResult.rows[0]
  if (!venue) return null
  const [contacts, facilities, auditoriums] = await Promise.all([
    pool.query<AdminCinemaVenueManage['contacts'][number]>(
      `select kind, label, value from cinema.venue_contacts
       where venue_id = $1 order by position, id limit 100`,
      [id],
    ),
    pool.query<AdminCinemaFacility>(
      `select distinct on (facility.slug) facility.slug, facility.name
       from cinema.venue_facilities relation
       join cinema.facilities facility on facility.slug = relation.facility_slug
         and facility.locale = relation.locale
       where relation.venue_id = $1
       order by facility.slug, (facility.locale = 'vi') desc limit 200`,
      [id],
    ),
    pool.query<AdminCinemaAuditorium>(
      `${auditoriumSelect} where auditorium.venue_id = $1 order by auditorium.code limit 200`,
      [id],
    ),
  ])
  const gallery = await pool.query<AdminCinemaGalleryImage & { objectPath: string }>(
    `select asset.id as "assetId", gallery.position, asset.alt_text as "altText",
       asset.media_type as "mediaType", asset.rights_status as "rightsStatus",
       asset.rights_owner as "rightsOwner", asset.license_reference as "licenseReference",
       ${iso('asset.rights_start')} as "rightsStart", ${iso('asset.rights_end')} as "rightsEnd",
       ${iso('asset.created_at')} as "createdAt", asset.object_path as "objectPath"
     from cinema.venue_gallery gallery
     join cinema.venue_media_assets asset on asset.id = gallery.asset_id
     where gallery.venue_id = $1 order by gallery.position limit 100`,
    [id],
  )
  return {
    ...venue,
    contacts: contacts.rows,
    facilities: facilities.rows,
    auditoriums: auditoriums.rows,
    gallery: gallery.rows.map(({ objectPath, ...image }) => ({
      ...image,
      previewUrl: signer ? signer(objectPath) : null,
    })),
  }
}

const auditoriumSelect = `select auditorium.id, auditorium.venue_id as "venueId", auditorium.code,
    auditorium.name, auditorium.status, ${iso('auditorium.published_at')} as "publishedAt",
    ${iso('auditorium.updated_at')} as "updatedAt",
    coalesce((
      select jsonb_agg(jsonb_build_object(
          'id', layout.id, 'version', layout.version, 'seatCount', layout.seat_count,
          'status', layout.status, 'publishedAt', ${iso('layout.published_at')},
          'createdAt', ${iso('layout.created_at')}, 'updatedAt', ${iso('layout.updated_at')},
          'sessionCount', (select count(*)::int from cinema.sessions session
            where session.auditorium_id = layout.auditorium_id and session.layout_version = layout.version)
        ) order by layout.version desc)
      from cinema.auditorium_layouts layout where layout.auditorium_id = auditorium.id
    ), '[]'::jsonb) as layouts
  from cinema.auditoriums auditorium`

export async function getStaffAuditorium(
  pool: Pool,
  id: string,
): Promise<AdminCinemaAuditorium | null> {
  const result = await pool.query<AdminCinemaAuditorium>(
    `${auditoriumSelect} where auditorium.id = $1`,
    [id],
  )
  return result.rows[0] ?? null
}

export async function getStaffLayout(
  pool: Pool,
  id: string,
): Promise<AdminCinemaLayoutDetail | null> {
  const result = await pool.query<AdminCinemaLayoutDetail>(
    `select layout.id, layout.auditorium_id as "auditoriumId", auditorium.code as "auditoriumCode",
       auditorium.venue_id as "venueId", layout.version, layout.seat_count as "seatCount",
       layout.status, layout.layout, ${iso('layout.published_at')} as "publishedAt",
       ${iso('layout.created_at')} as "createdAt", ${iso('layout.updated_at')} as "updatedAt"
     from cinema.auditorium_layouts layout
     join cinema.auditoriums auditorium on auditorium.id = layout.auditorium_id
     where layout.id = $1`,
    [id],
  )
  return result.rows[0] ?? null
}

/* --------------------------------------------------------------- sessions */

const sessionSelect = `select session.id, session.version, session.movie_slug as "movieSlug",
    session.venue_id as "venueId", venue.slug as "venueSlug", venue.name as "venueName",
    city.name as "cityName", city.timezone, session.auditorium_id as "auditoriumId",
    auditorium.code as "auditoriumCode", auditorium.name as "auditoriumName",
    session.layout_version as "layoutVersion", coalesce(layout.seat_count, 0) as "seatCount",
    session.format_slug as "formatSlug", ${iso('session.starts_at')} as "startsAt",
    ${iso('session.ends_at')} as "endsAt", session.status, session.sales_state as "salesState",
    ${iso('session.published_at')} as "publishedAt", ${iso('session.created_at')} as "createdAt",
    ${iso('session.updated_at')} as "updatedAt"
  from cinema.sessions session
  join cinema.venues venue on venue.id = session.venue_id
  join cinema.cities city on city.id = venue.city_id
  join cinema.auditoriums auditorium on auditorium.id = session.auditorium_id
  left join cinema.auditorium_layouts layout on layout.auditorium_id = session.auditorium_id
    and layout.version = session.layout_version`

export async function listStaffSessions(
  pool: Pool,
  query: AdminCinemaSessionQuery,
  after?: { startsAt: string; id: string },
): Promise<AdminCinemaSession[]> {
  const result = await pool.query<AdminCinemaSession>(
    `${sessionSelect}
     where session.starts_at >= $1::timestamptz and session.starts_at < $2::timestamptz
       and ($3::uuid is null or session.venue_id = $3)
       and ($4::uuid is null or session.auditorium_id = $4)
       and ($5::text is null or session.movie_slug = $5)
       and ($6::text is null or session.status = $6)
       and ($7::text is null or session.sales_state = $7)
       and ($8::timestamptz is null or (session.starts_at, session.id) > ($8::timestamptz, $9::uuid))
     order by session.starts_at, session.id limit $10`,
    [
      query.from,
      query.to,
      query.venueId ?? null,
      query.auditoriumId ?? null,
      query.movieSlug ?? null,
      query.status ?? null,
      query.salesState ?? null,
      after?.startsAt ?? null,
      after?.id ?? null,
      query.limit + 1,
    ],
  )
  return result.rows
}

export async function getStaffSession(pool: Pool, id: string): Promise<AdminCinemaSession | null> {
  const result = await pool.query<AdminCinemaSession>(`${sessionSelect} where session.id = $1`, [id])
  return result.rows[0] ?? null
}

/* ---------------------------------------------------------- ticket classes */

const ticketClassSelect = `select ticket.id, ticket.slug, ticket.locale, ticket.label, ticket.status,
    (select count(*)::int from cinema.pricing_rules rule where rule.ticket_class_id = ticket.id) as "pricingRuleCount",
    ${iso('ticket.published_at')} as "publishedAt", ${iso('ticket.created_at')} as "createdAt",
    ${iso('ticket.updated_at')} as "updatedAt"
  from cinema.ticket_classes ticket`

export async function listStaffTicketClasses(
  pool: Pool,
  query: AdminCinemaTicketClassQuery,
): Promise<AdminCinemaTicketClass[]> {
  const result = await pool.query<AdminCinemaTicketClass>(
    `${ticketClassSelect}
     where ($1::text is null or ticket.status = $1)
       and ($2::text is null or ticket.locale = $2)
       and ($3::uuid is null or ticket.id < $3)
     order by ticket.id desc limit $4`,
    [query.status ?? null, query.locale ?? null, query.cursor ?? null, query.limit + 1],
  )
  return result.rows
}

export async function getStaffTicketClass(
  pool: Pool,
  id: string,
): Promise<AdminCinemaTicketClass | null> {
  const result = await pool.query<AdminCinemaTicketClass>(`${ticketClassSelect} where ticket.id = $1`, [
    id,
  ])
  return result.rows[0] ?? null
}

/* ------------------------------------------------------------ price rules */

const priceRuleSelect = `select rule.id, rule.version, rule.venue_id as "venueId", venue.slug as "venueSlug",
    venue.name as "venueName", rule.ticket_class_id as "ticketClassId", ticket.slug as "ticketClassSlug",
    ticket.label as "ticketClassLabel", rule.format_slug as "formatSlug", rule.day_of_week as "dayOfWeek",
    to_char(rule.starts_local_time, 'HH24:MI') as "startsLocalTime",
    to_char(rule.ends_local_time, 'HH24:MI') as "endsLocalTime",
    rule.valid_from::text as "validFrom", rule.valid_until::text as "validUntil", rule.priority,
    rule.amount::text as amount, rule.fee_amount::text as "feeAmount", rule.currency, rule.status,
    exists (
      select 1 from cinema.pricing_rules newer
      where newer.venue_id = rule.venue_id and newer.ticket_class_id = rule.ticket_class_id
        and newer.format_slug is not distinct from rule.format_slug
        and newer.day_of_week = rule.day_of_week and newer.starts_local_time = rule.starts_local_time
        and newer.version > rule.version
    ) as "hasNewerVersion",
    ${iso('rule.published_at')} as "publishedAt", ${iso('rule.created_at')} as "createdAt",
    ${iso('rule.updated_at')} as "updatedAt"
  from cinema.pricing_rules rule
  join cinema.venues venue on venue.id = rule.venue_id
  join cinema.ticket_classes ticket on ticket.id = rule.ticket_class_id`

export async function listStaffPriceRules(
  pool: Pool,
  query: AdminCinemaPriceRuleQuery,
): Promise<AdminCinemaPriceRule[]> {
  const result = await pool.query<AdminCinemaPriceRule>(
    `${priceRuleSelect}
     where ($1::uuid is null or rule.venue_id = $1)
       and ($2::uuid is null or rule.ticket_class_id = $2)
       and ($3::text is null or rule.status = $3)
       and ($4::int is null or rule.day_of_week = $4)
       and ($5::text is null or strpos(lower(ticket.label), lower($5)) > 0
         or strpos(ticket.slug, lower($5)) > 0 or strpos(lower(venue.name), lower($5)) > 0)
       and ($6::uuid is null or rule.id < $6)
     order by rule.id desc limit $7`,
    [
      query.venueId ?? null,
      query.ticketClassId ?? null,
      query.status ?? null,
      query.dayOfWeek ?? null,
      query.q ?? null,
      query.cursor ?? null,
      query.limit + 1,
    ],
  )
  return result.rows
}

export async function getStaffPriceRule(
  pool: Pool,
  id: string,
): Promise<AdminCinemaPriceRule | null> {
  const result = await pool.query<AdminCinemaPriceRule>(`${priceRuleSelect} where rule.id = $1`, [id])
  return result.rows[0] ?? null
}

/* ------------------------------------------------------------------ audit */

export async function listStaffAudit(
  pool: Pool,
  entityType: AdminCinemaEntity,
  entityId: string,
): Promise<AdminCinemaAuditEvent[]> {
  const result = await pool.query<AdminCinemaAuditEvent & { occurred_at: Date }>(
    `select * from (
       select id::text, entity_type as "entityType", entity_id as "entityId", action,
         from_status as "fromStatus", to_status as "toStatus", actor_id as "actorId",
         reason_code as "reasonCode", ${iso('occurred_at')} as "occurredAt", occurred_at
       from cinema.audit_log where entity_type = $1 and entity_id = $2
       union all
       select 'sales-' || id::text, 'sessions', session_id, 'sales_' || to_state,
         from_state, to_state, actor_id, reason_code, ${iso('occurred_at')}, occurred_at
       from cinema.session_state_audit where $1 = 'sessions' and session_id = $2
     ) events order by occurred_at desc, id desc limit 200`,
    [entityType, entityId],
  )
  return result.rows.map(({ occurred_at: _ignored, ...event }) => event as AdminCinemaAuditEvent)
}

/* --------------------------------------------------------------- overview */

const emptyCounts = (): AdminCinemaStatusCounts => ({
  draft: 0,
  in_review: 0,
  changes_requested: 0,
  published: 0,
  archived: 0,
})

export async function getStaffOverview(pool: Pool): Promise<AdminCinemaOverview> {
  const [statusRows, salesRows, upcoming, seats, perDay] = await Promise.all([
    pool.query<{ entity: string; status: keyof AdminCinemaStatusCounts; count: number }>(
      `select 'cities' as entity, status, count(*)::int as count from cinema.cities group by status
       union all select 'venues', status, count(*)::int from cinema.venues group by status
       union all select 'auditoriums', status, count(*)::int from cinema.auditoriums group by status
       union all select 'layouts', status, count(*)::int from cinema.auditorium_layouts group by status
       union all select 'sessions', status, count(*)::int from cinema.sessions group by status
       union all select 'ticketClasses', status, count(*)::int from cinema.ticket_classes group by status
       union all select 'pricingRules', status, count(*)::int from cinema.pricing_rules group by status`,
    ),
    pool.query<{ sales_state: 'open' | 'closed' | 'cancelled'; count: number }>(
      `select sales_state, count(*)::int as count from cinema.sessions
       where status = 'published' group by sales_state`,
    ),
    pool.query<{ upcoming: number; open: number }>(
      `select count(*)::int as upcoming,
         count(*) filter (where sales_state = 'open')::int as open
       from cinema.sessions
       where status = 'published' and sales_state <> 'cancelled' and starts_at > now()`,
    ),
    pool.query<{ seats: string | null }>(
      `select coalesce(sum(latest.seat_count), 0)::text as seats from (
         select distinct on (layout.auditorium_id) layout.seat_count
         from cinema.auditorium_layouts layout
         join cinema.auditoriums auditorium on auditorium.id = layout.auditorium_id
           and auditorium.status = 'published'
         join cinema.venues venue on venue.id = auditorium.venue_id and venue.status = 'published'
         where layout.status = 'published'
         order by layout.auditorium_id, layout.version desc
       ) latest`,
    ),
    pool.query<{ date: string; total: number; published: number; open: number }>(
      `with days as (
         select ((now() at time zone 'Asia/Ho_Chi_Minh')::date + offs)::date as day from generate_series(0, 13) offs
       ), local_sessions as (
         select (session.starts_at at time zone city.timezone)::date as day, session.status,
           session.sales_state
         from cinema.sessions session
         join cinema.venues venue on venue.id = session.venue_id
         join cinema.cities city on city.id = venue.city_id
         where session.starts_at >= now() - interval '1 day'
           and session.starts_at < now() + interval '15 days'
           and session.status <> 'archived'
       )
       select days.day::text as date,
         count(local_sessions.day)::int as total,
         count(local_sessions.day) filter (where local_sessions.status = 'published')::int as published,
         count(local_sessions.day) filter (
           where local_sessions.status = 'published' and local_sessions.sales_state = 'open')::int as open
       from days left join local_sessions on local_sessions.day = days.day
       group by days.day order by days.day`,
    ),
  ])
  const counts = {
    cities: emptyCounts(),
    venues: emptyCounts(),
    auditoriums: emptyCounts(),
    layouts: emptyCounts(),
    sessions: emptyCounts(),
    ticketClasses: emptyCounts(),
    pricingRules: emptyCounts(),
  }
  for (const row of statusRows.rows) {
    const bucket = counts[row.entity as keyof typeof counts]
    if (bucket && row.status in bucket) bucket[row.status] = row.count
  }
  const salesStates = { open: 0, closed: 0, cancelled: 0 }
  for (const row of salesRows.rows) salesStates[row.sales_state] = row.count
  return {
    generatedAt: new Date().toISOString(),
    counts,
    salesStates,
    upcomingSessions: upcoming.rows[0]?.upcoming ?? 0,
    upcomingOpenSessions: upcoming.rows[0]?.open ?? 0,
    publishedSeats: Number(seats.rows[0]?.seats ?? 0),
    sessionsPerDay: perDay.rows,
  }
}
