begin;
set local role cineverse_booking_owner;

alter default privileges in schema booking
  revoke insert, update, delete, truncate, references, trigger on tables from cineverse_booking_runtime;
alter default privileges in schema booking
  grant select on tables to cineverse_booking_runtime;
alter default privileges in schema booking
  revoke usage, select, update on sequences from cineverse_booking_runtime;

create table booking.seat_holds (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null,
  owner_id uuid not null,
  layout_version integer not null check (layout_version > 0),
  idempotency_key text not null check (char_length(idempotency_key) between 16 and 128),
  request_fingerprint char(64) not null,
  status text not null default 'active' check (status in ('active', 'released', 'expired', 'confirmed')),
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, idempotency_key),
  unique (id, session_id, layout_version),
  check (expires_at > created_at and expires_at <= created_at + interval '15 minutes')
);
create index seat_holds_owner_created_idx on booking.seat_holds (owner_id, created_at desc);
create index seat_holds_expiry_idx on booking.seat_holds (expires_at, id)
  where status = 'active';
create index seat_holds_session_expiry_idx on booking.seat_holds (session_id, expires_at)
  where status = 'active';

create table booking.seat_inventory (
  session_id uuid not null,
  layout_version integer not null check (layout_version > 0),
  seat_id text not null check (seat_id ~ '^[A-Za-z0-9_-]{1,32}$'),
  group_id text not null check (group_id ~ '^[A-Za-z0-9_-]{1,32}$'),
  row_label text not null check (row_label ~ '^[A-Za-z0-9_-]{1,8}$'),
  column_number smallint not null check (column_number between 1 and 500),
  group_type text not null check (group_type in ('single', 'vip', 'couple', 'triple')),
  group_size smallint not null check (group_size between 1 and 3),
  state text not null check (state in ('available', 'blocked', 'held', 'sold')),
  current_hold_id uuid references booking.seat_holds (id) on delete restrict,
  hold_expires_at timestamptz,
  sold_order_id uuid,
  updated_at timestamptz not null default now(),
  primary key (session_id, layout_version, seat_id),
  check (
    (state in ('available', 'blocked') and current_hold_id is null and hold_expires_at is null and sold_order_id is null) or
    (state = 'held' and current_hold_id is not null and hold_expires_at is not null and sold_order_id is null) or
    (state = 'sold' and current_hold_id is null and hold_expires_at is null and sold_order_id is not null)
  ),
  check (
    (group_type in ('single', 'vip') and group_size = 1) or
    (group_type = 'couple' and group_size = 2) or
    (group_type = 'triple' and group_size = 3)
  )
);
create unique index seat_inventory_one_active_seat_idx
  on booking.seat_inventory (session_id, seat_id)
  where state in ('held', 'sold');
create index seat_inventory_session_view_idx
  on booking.seat_inventory (session_id, layout_version, state, row_label, column_number);
create index seat_inventory_hold_idx on booking.seat_inventory (current_hold_id)
  where current_hold_id is not null;

create table booking.hold_seats (
  hold_id uuid not null,
  session_id uuid not null,
  layout_version integer not null,
  seat_id text not null,
  created_at timestamptz not null default now(),
  primary key (hold_id, seat_id),
  foreign key (session_id, layout_version, seat_id)
    references booking.seat_inventory (session_id, layout_version, seat_id) on delete restrict,
  foreign key (hold_id, session_id, layout_version)
    references booking.seat_holds (id, session_id, layout_version) on delete restrict
);
create index hold_seats_session_idx on booking.hold_seats (session_id, layout_version, seat_id);

create table booking.hold_events_outbox (
  id bigint generated always as identity primary key,
  aggregate_id uuid not null references booking.seat_holds (id) on delete restrict,
  event_type text not null check (event_type in ('seat_hold.created', 'seat_hold.released', 'seat_hold.expired')),
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  created_at timestamptz not null default now(),
  delivered_at timestamptz,
  attempts integer not null default 0 check (attempts >= 0),
  next_attempt_at timestamptz not null default now()
);
create index hold_events_pending_idx on booking.hold_events_outbox (next_attempt_at, id)
  where delivered_at is null;

create function booking.validate_hold_transition()
returns trigger
language plpgsql
set search_path = pg_catalog, booking
as $$
begin
  if tg_op = 'DELETE' then raise exception 'Seat hold history must be retained'; end if;
  if (to_jsonb(old) - 'status' - 'updated_at') is distinct from
     (to_jsonb(new) - 'status' - 'updated_at') then
    raise exception 'Seat hold identity, ownership and expiry are immutable';
  end if;
  if old.status <> 'active' or new.status not in ('released', 'expired', 'confirmed') then
    raise exception 'Invalid seat hold state transition';
  end if;
  if new.status = 'expired' and old.expires_at > now() then
    raise exception 'A seat hold cannot expire before its deadline';
  end if;
  if new.status = 'confirmed' and old.expires_at <= now() then
    raise exception 'An expired seat hold cannot be confirmed';
  end if;
  return new;
end;
$$;

create function booking.validate_seat_inventory_transition()
returns trigger
language plpgsql
set search_path = pg_catalog, booking
as $$
declare
  owning_hold_status text;
  owning_hold_session uuid;
  owning_hold_layout integer;
  owning_hold_expiry timestamptz;
begin
  if tg_op = 'DELETE' then raise exception 'Seat inventory history must be retained'; end if;
  if (to_jsonb(old) - 'state' - 'current_hold_id' - 'hold_expires_at' - 'sold_order_id' - 'updated_at') is distinct from
     (to_jsonb(new) - 'state' - 'current_hold_id' - 'hold_expires_at' - 'sold_order_id' - 'updated_at') then
    raise exception 'Seat identity and layout are immutable within a layout version';
  end if;

  if old.state is not distinct from new.state then
    if (to_jsonb(old) - 'updated_at') is distinct from (to_jsonb(new) - 'updated_at') then
      raise exception 'Seat state fields must change with the seat state';
    end if;
    return new;
  end if;

  if old.state = 'available' and new.state = 'held' then
    select status, session_id, layout_version, expires_at
      into owning_hold_status, owning_hold_session, owning_hold_layout, owning_hold_expiry
    from booking.seat_holds where id = new.current_hold_id;
    if owning_hold_status <> 'active'
      or owning_hold_session <> new.session_id
      or owning_hold_layout <> new.layout_version
      or owning_hold_expiry is distinct from new.hold_expires_at then
      raise exception 'Seat inventory does not match an active hold';
    end if;
  elsif old.state = 'held' and new.state = 'available' then
    select status into owning_hold_status
    from booking.seat_holds where id = old.current_hold_id;
    if owning_hold_status not in ('released', 'expired') then
      raise exception 'A held seat can only be released by its owning hold';
    end if;
  elsif old.state = 'held' and new.state = 'sold' then
    select status into owning_hold_status
    from booking.seat_holds where id = old.current_hold_id;
    if owning_hold_status <> 'confirmed' then
      raise exception 'A held seat can only be sold from a confirmed hold';
    end if;
  else
    raise exception 'Invalid seat inventory state transition';
  end if;
  return new;
end;
$$;

create function booking.validate_hold_group_atomicity()
returns trigger
language plpgsql
set search_path = pg_catalog, booking
as $$
declare
  expected_size integer;
  held_size integer;
  group_key text;
begin
  select group_id, group_size into group_key, expected_size
  from booking.seat_inventory
  where session_id = new.session_id and layout_version = new.layout_version and seat_id = new.seat_id;

  select count(*) into held_size
  from booking.hold_seats hs
  join booking.seat_inventory inventory
    on inventory.session_id = hs.session_id
    and inventory.layout_version = hs.layout_version
    and inventory.seat_id = hs.seat_id
  where hs.hold_id = new.hold_id and inventory.group_id = group_key
    and inventory.state = 'held' and inventory.current_hold_id = new.hold_id;

  if held_size <> expected_size then
    raise exception 'All physical places in a seat group must be held atomically';
  end if;
  return null;
end;
$$;

create function booking.validate_hold_has_seats()
returns trigger
language plpgsql
set search_path = pg_catalog, booking
as $$
declare
  linked_count integer;
  owned_count integer;
begin
  select count(*) into linked_count
  from booking.hold_seats
  where hold_id = new.id;

  select count(*) into owned_count
  from booking.hold_seats link
  join booking.seat_inventory inventory
    on inventory.session_id = link.session_id
    and inventory.layout_version = link.layout_version
    and inventory.seat_id = link.seat_id
  where link.hold_id = new.id and inventory.state = 'held'
    and inventory.current_hold_id = new.id;

  if linked_count = 0 or linked_count <> owned_count then
    raise exception 'A new seat hold must own every linked inventory place';
  end if;
  return null;
end;
$$;

create function booking.reject_hold_history_mutation()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  raise exception 'Seat hold history is append-only';
end;
$$;

create trigger seat_holds_validate_update
  before update or delete on booking.seat_holds
  for each row execute function booking.validate_hold_transition();
create trigger seat_inventory_validate
  before update or delete on booking.seat_inventory
  for each row execute function booking.validate_seat_inventory_transition();
create constraint trigger hold_group_atomicity
  after insert on booking.hold_seats
  deferrable initially deferred
  for each row execute function booking.validate_hold_group_atomicity();
create constraint trigger hold_must_own_seats
  after insert on booking.seat_holds
  deferrable initially deferred
  for each row execute function booking.validate_hold_has_seats();
create trigger hold_seats_append_only
  before update or delete on booking.hold_seats
  for each row execute function booking.reject_hold_history_mutation();
create trigger hold_seats_no_truncate
  before truncate on booking.hold_seats
  for each statement execute function booking.reject_hold_history_mutation();

revoke all on all tables in schema booking from public;
revoke insert, update, delete, truncate, references, trigger on all tables in schema booking
  from cineverse_booking_runtime;
grant select, insert on booking.seat_holds to cineverse_booking_runtime;
grant update (status, updated_at) on booking.seat_holds to cineverse_booking_runtime;
grant select, insert on booking.seat_inventory to cineverse_booking_runtime;
grant update (state, current_hold_id, hold_expires_at, sold_order_id, updated_at)
  on booking.seat_inventory to cineverse_booking_runtime;
grant select, insert on booking.hold_seats to cineverse_booking_runtime;
grant select, insert on booking.hold_events_outbox to cineverse_booking_runtime;
revoke all on all sequences in schema booking from public, cineverse_booking_runtime;
revoke all on function booking.validate_hold_transition() from public;
revoke all on function booking.validate_seat_inventory_transition() from public;
revoke all on function booking.validate_hold_group_atomicity() from public;
revoke all on function booking.validate_hold_has_seats() from public;
revoke all on function booking.reject_hold_history_mutation() from public;

commit;
