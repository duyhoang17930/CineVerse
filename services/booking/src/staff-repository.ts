import type { Pool } from '@cineverse/database'
import type {
  AdminBookingConcession,
  AdminBookingOfferQuery,
  AdminBookingPromotion,
} from '@cineverse/contracts'

export async function listStaffConcessions(
  pool: Pool,
  filters: AdminBookingOfferQuery,
): Promise<AdminBookingConcession[]> {
  const result = await pool.query<AdminBookingConcession>(
    `select id, code, locale, version, label, amount::text as amount, currency::text as currency,
       valid_from::text as "validFrom", valid_until::text as "validUntil",
       source_owner as "sourceOwner", source_reference as "sourceReference",
       published_at::text as "publishedAt"
     from booking.concession_prices
     where status = 'published' and locale = $1
       and valid_from <= clock_timestamp()
       and (valid_until is null or valid_until > clock_timestamp())
       and ($2::uuid is null or id < $2)
     order by id desc limit $3`,
    [filters.locale, filters.cursor ?? null, filters.limit + 1],
  )
  return result.rows
}

export async function listStaffPromotions(
  pool: Pool,
  filters: AdminBookingOfferQuery,
): Promise<AdminBookingPromotion[]> {
  const result = await pool.query<AdminBookingPromotion>(
    `select id, version, label, locale, currency::text as currency,
       discount_type as "discountType", discount_value::text as "discountValue",
       maximum_discount::text as "maximumDiscount",
       minimum_ticket_subtotal::text as "minimumTicketSubtotal", maximum_redemptions as "maximumRedemptions",
       maximum_per_member as "maximumPerMember", reservation_count as "reservationCount",
       redemption_count as "redemptionCount", valid_from::text as "validFrom",
       valid_until::text as "validUntil", funding_owner as "fundingOwner",
       source_owner as "sourceOwner", source_reference as "sourceReference",
       published_at::text as "publishedAt"
     from booking.promotion_campaigns
     where status = 'published' and locale = $1
       and valid_from <= clock_timestamp()
       and (valid_until is null or valid_until > clock_timestamp())
       and ($2::uuid is null or id < $2)
     order by id desc limit $3`,
    [filters.locale, filters.cursor ?? null, filters.limit + 1],
  )
  return result.rows
}
