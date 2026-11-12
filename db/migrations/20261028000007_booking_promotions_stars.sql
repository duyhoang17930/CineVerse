begin;
set local role cineverse_booking_owner;

alter table booking.orders
  add constraint orders_id_owner_unique unique (id, owner_id);

create table booking.promotion_campaigns (
  id uuid primary key default gen_random_uuid(),
  code_hash char(64) not null check (code_hash ~ '^[a-f0-9]{64}$'),
  version integer not null check (version > 0),
  locale text not null check (locale ~ '^[a-z]{2}(-[A-Z]{2})?$'),
  label text not null check (char_length(label) between 1 and 120),
  currency char(3) not null check (currency ~ '^[A-Z]{3}$'),
  discount_type text not null check (discount_type in ('fixed', 'basis_points')),
  discount_value bigint not null check (discount_value > 0),
  maximum_discount bigint not null check (maximum_discount > 0),
  minimum_ticket_subtotal bigint not null default 0 check (minimum_ticket_subtotal >= 0),
  maximum_redemptions integer not null check (maximum_redemptions > 0),
  maximum_per_member integer not null check (maximum_per_member between 1 and maximum_redemptions),
  reservation_count integer not null default 0 check (reservation_count >= 0),
  redemption_count integer not null default 0 check (redemption_count >= 0),
  valid_from timestamptz not null,
  valid_until timestamptz,
  funding_owner text check (funding_owner is null or char_length(funding_owner) between 1 and 160),
  source_owner text check (source_owner is null or char_length(source_owner) between 1 and 160),
  source_reference text check (source_reference is null or char_length(source_reference) between 1 and 1000),
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  unique (code_hash, locale, version),
  check (valid_until is null or valid_until > valid_from),
  check (discount_type <> 'basis_points' or discount_value <= 10000),
  check (reservation_count + redemption_count <= maximum_redemptions),
  check (
    status <> 'published' or
    (published_at is not null and funding_owner is not null and source_owner is not null and source_reference is not null)
  )
);
create unique index promotion_campaigns_code_current_idx
  on booking.promotion_campaigns (code_hash, locale, currency)
  where status = 'published';

create function booking.protect_published_promotion()
returns trigger
language plpgsql
set search_path = pg_catalog, booking
as $$
begin
  if tg_op = 'DELETE' then raise exception 'Promotion history must be retained'; end if;
  if old.status = 'published' then
    if new.status not in ('published', 'archived') or
       (to_jsonb(old) - 'status' - 'reservation_count' - 'redemption_count') is distinct from
       (to_jsonb(new) - 'status' - 'reservation_count' - 'redemption_count') then
      raise exception 'Published promotion terms are immutable';
    end if;
  end if;
  if old.status = 'archived' and (new.status <> 'archived' or
     (to_jsonb(old) - 'reservation_count' - 'redemption_count') is distinct from
     (to_jsonb(new) - 'reservation_count' - 'redemption_count')) then
    raise exception 'Archived promotion records are immutable';
  end if;
  return new;
end;
$$;

create trigger promotion_campaigns_immutable
  before update or delete on booking.promotion_campaigns
  for each row execute function booking.protect_published_promotion();

create table booking.promotion_claims (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references booking.promotion_campaigns (id) on delete restrict,
  order_id uuid not null,
  owner_id uuid not null,
  discount_amount bigint not null check (discount_amount > 0),
  currency char(3) not null check (currency ~ '^[A-Z]{3}$'),
  status text not null default 'reserved' check (status in ('reserved', 'captured', 'released')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (order_id),
  foreign key (order_id, owner_id) references booking.orders (id, owner_id) on delete restrict
);
create index promotion_claims_member_idx
  on booking.promotion_claims (campaign_id, owner_id, status);

create function booking.validate_promotion_claim_transition()
returns trigger
language plpgsql
set search_path = pg_catalog, booking
as $$
begin
  if tg_op = 'DELETE' then raise exception 'Promotion claim history must be retained'; end if;
  if (to_jsonb(old) - 'status' - 'updated_at') is distinct from
     (to_jsonb(new) - 'status' - 'updated_at') then
    raise exception 'Promotion claim identity and discount are immutable';
  end if;
  if old.status <> 'reserved' or new.status not in ('captured', 'released') then
    raise exception 'Invalid promotion claim transition';
  end if;
  return new;
end;
$$;

create trigger promotion_claims_guard_update
  before update or delete on booking.promotion_claims
  for each row execute function booking.validate_promotion_claim_transition();

create table booking.order_star_operations (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references booking.orders (id) on delete restrict,
  owner_id uuid not null,
  points integer not null check (points between 1 and 1000000),
  status text not null default 'pending_reserve' check (status in (
    'pending_reserve', 'reserve_inflight', 'reserved', 'release_pending', 'release_inflight',
    'released', 'capture_pending', 'capture_inflight', 'captured', 'failed'
  )),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (order_id, owner_id) references booking.orders (id, owner_id) on delete restrict
);
create index order_star_operations_pending_idx
  on booking.order_star_operations (status, created_at)
  where status in ('pending_reserve', 'reserve_inflight', 'release_pending', 'release_inflight',
    'capture_pending', 'capture_inflight');

create function booking.validate_order_stars_transition()
returns trigger
language plpgsql
set search_path = pg_catalog, booking
as $$
declare
  allowed boolean;
begin
  if tg_op = 'DELETE' then raise exception 'Stars operation history must be retained'; end if;
  if (to_jsonb(old) - 'status' - 'updated_at') is distinct from
     (to_jsonb(new) - 'status' - 'updated_at') then
    raise exception 'Stars operation owner and amount are immutable';
  end if;
  allowed := case old.status
    when 'pending_reserve' then new.status in ('reserve_inflight', 'released', 'failed')
    when 'reserve_inflight' then new.status in ('pending_reserve', 'reserved', 'release_pending', 'failed', 'released')
    when 'reserved' then new.status in ('release_pending', 'capture_pending')
    when 'release_pending' then new.status in ('release_inflight', 'released')
    when 'release_inflight' then new.status in ('release_pending', 'released')
    when 'capture_pending' then new.status in ('capture_inflight', 'release_pending')
    when 'capture_inflight' then new.status in ('capture_pending', 'captured')
    else false
  end;
  if not allowed then raise exception 'Invalid Stars operation transition'; end if;
  return new;
end;
$$;

create trigger order_star_operations_guard_update
  before update or delete on booking.order_star_operations
  for each row execute function booking.validate_order_stars_transition();

alter table booking.hold_events_outbox
  drop constraint booking_events_event_type_check;
alter table booking.hold_events_outbox
  add constraint booking_events_event_type_check
  check (event_type in (
    'seat_hold.created', 'seat_hold.released', 'seat_hold.expired',
    'order.created', 'order.cancelled', 'order.expired',
    'promotion.reserved', 'promotion.captured', 'promotion.released',
    'stars.reserve', 'stars.capture', 'stars.release'
  ));

alter table booking.promotion_campaigns enable row level security;
alter table booking.promotion_claims enable row level security;
alter table booking.order_star_operations enable row level security;
create policy booking_runtime_promotions
  on booking.promotion_campaigns for select to cineverse_booking_runtime using (true);
create policy booking_runtime_promotion_counters
  on booking.promotion_campaigns for update to cineverse_booking_runtime
  using (status in ('published', 'archived'))
  with check (status in ('published', 'archived'));
create policy booking_runtime_promotion_claims
  on booking.promotion_claims for all to cineverse_booking_runtime using (true) with check (true);
create policy booking_runtime_star_operations
  on booking.order_star_operations for all to cineverse_booking_runtime using (true) with check (true);

revoke all on booking.promotion_campaigns, booking.promotion_claims, booking.order_star_operations from public;
revoke insert, update, delete, truncate, references, trigger
  on booking.promotion_campaigns, booking.promotion_claims, booking.order_star_operations
  from cineverse_booking_runtime;
grant select on booking.promotion_campaigns to cineverse_booking_runtime;
grant update (reservation_count, redemption_count)
  on booking.promotion_campaigns to cineverse_booking_runtime;
grant select, insert on booking.promotion_claims to cineverse_booking_runtime;
grant update (status, updated_at) on booking.promotion_claims to cineverse_booking_runtime;
grant select, insert on booking.order_star_operations to cineverse_booking_runtime;
grant update (status, updated_at) on booking.order_star_operations to cineverse_booking_runtime;
grant update (attempts, next_attempt_at, delivered_at)
  on booking.hold_events_outbox to cineverse_booking_runtime;
revoke all on all sequences in schema booking from public, cineverse_booking_runtime;
revoke all on function booking.protect_published_promotion() from public;
revoke all on function booking.validate_promotion_claim_transition() from public;
revoke all on function booking.validate_order_stars_transition() from public;

commit;
