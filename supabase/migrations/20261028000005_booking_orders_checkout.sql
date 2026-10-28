begin;
set local role cineverse_booking_owner;

alter table booking.seat_holds
  add constraint seat_holds_id_owner_unique unique (id, owner_id);
alter table booking.seat_holds
  add constraint seat_holds_id_owner_session_layout_unique
  unique (id, owner_id, session_id, layout_version);

create table booking.concession_prices (
  id uuid primary key default gen_random_uuid(),
  code text not null check (code ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  locale text not null check (locale ~ '^[a-z]{2}(-[A-Z]{2})?$'),
  version integer not null check (version > 0),
  label text not null check (char_length(label) between 1 and 160),
  amount bigint not null check (amount >= 0),
  currency char(3) not null check (currency ~ '^[A-Z]{3}$'),
  valid_from timestamptz not null,
  valid_until timestamptz,
  source_owner text,
  source_reference text,
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  unique (code, locale, version),
  check (valid_until is null or valid_until > valid_from),
  check (
    status <> 'published' or
    (published_at is not null and source_owner is not null and source_reference is not null)
  )
);
create index concession_prices_current_idx
  on booking.concession_prices (code, locale, valid_from, valid_until)
  where status = 'published';

create function booking.protect_published_concession_price()
returns trigger
language plpgsql
set search_path = pg_catalog, booking
as $$
begin
  if old.status = 'published' then
    raise exception 'Published concession prices are immutable; publish a new version';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

create trigger concession_prices_immutable
  before update or delete on booking.concession_prices
  for each row execute function booking.protect_published_concession_price();

create table booking.checkout_quotes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  hold_id uuid not null,
  session_id uuid not null,
  layout_version integer not null check (layout_version > 0),
  session_version integer not null check (session_version > 0),
  cinema_quote_id uuid not null,
  idempotency_key text not null check (char_length(idempotency_key) between 16 and 128),
  request_fingerprint char(64) not null,
  status text not null default 'active' check (status in ('active', 'used')),
  expires_at timestamptz not null,
  total_amount bigint not null check (total_amount >= 0),
  currency char(3) not null check (currency ~ '^[A-Z]{3}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, idempotency_key),
  unique (id, owner_id, hold_id, session_version),
  foreign key (hold_id, owner_id, session_id, layout_version)
    references booking.seat_holds (id, owner_id, session_id, layout_version) on delete restrict,
  check (expires_at > created_at and expires_at <= created_at + interval '2 minutes')
);
create index checkout_quotes_owner_created_idx on booking.checkout_quotes (owner_id, created_at desc);
create index checkout_quotes_expiry_idx on booking.checkout_quotes (expires_at) where status = 'active';

create table booking.checkout_quote_lines (
  id bigint generated always as identity primary key,
  quote_id uuid not null references booking.checkout_quotes (id) on delete restrict,
  kind text not null check (kind in ('ticket', 'fee', 'concession', 'discount')),
  item_code text not null check (char_length(item_code) between 1 and 120),
  label text not null check (char_length(label) between 1 and 160),
  quantity smallint not null check (quantity between 1 and 8),
  unit_amount bigint not null check (unit_amount >= 0),
  total_amount bigint not null,
  currency char(3) not null check (currency ~ '^[A-Z]{3}$'),
  source_snapshot jsonb not null check (jsonb_typeof(source_snapshot) = 'object'),
  created_at timestamptz not null default now(),
  check (
    (kind = 'discount' and total_amount = -(unit_amount * quantity)) or
    (kind <> 'discount' and total_amount = unit_amount * quantity)
  )
);
create index checkout_quote_lines_quote_idx on booking.checkout_quote_lines (quote_id, id);

create table booking.orders (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  hold_id uuid not null unique,
  quote_id uuid not null unique,
  idempotency_key text not null check (char_length(idempotency_key) between 16 and 128),
  request_fingerprint char(64) not null,
  session_id uuid not null,
  layout_version integer not null check (layout_version > 0),
  session_version integer not null check (session_version > 0),
  status text not null default 'awaiting_payment'
    check (status in ('awaiting_payment', 'cancelled', 'expired', 'paid', 'confirmed', 'reconciliation')),
  total_amount bigint not null check (total_amount >= 0),
  currency char(3) not null check (currency ~ '^[A-Z]{3}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, idempotency_key),
  unique (id, hold_id),
  foreign key (hold_id, owner_id, session_id, layout_version)
    references booking.seat_holds (id, owner_id, session_id, layout_version) on delete restrict,
  foreign key (quote_id, owner_id, hold_id, session_version)
    references booking.checkout_quotes (id, owner_id, hold_id, session_version) on delete restrict
);
create index orders_owner_created_idx on booking.orders (owner_id, created_at desc);
create index orders_expiry_idx on booking.orders (hold_id) where status = 'awaiting_payment';

alter table booking.seat_inventory
  add constraint seat_inventory_sold_order_fk
  foreign key (sold_order_id) references booking.orders (id) on delete restrict;

create table booking.order_lines (
  id bigint generated always as identity primary key,
  order_id uuid not null references booking.orders (id) on delete restrict,
  kind text not null check (kind in ('ticket', 'fee', 'concession', 'discount')),
  item_code text not null check (char_length(item_code) between 1 and 120),
  label text not null check (char_length(label) between 1 and 160),
  quantity smallint not null check (quantity between 1 and 8),
  unit_amount bigint not null check (unit_amount >= 0),
  total_amount bigint not null,
  currency char(3) not null check (currency ~ '^[A-Z]{3}$'),
  source_snapshot jsonb not null check (jsonb_typeof(source_snapshot) = 'object'),
  created_at timestamptz not null default now(),
  check (
    (kind = 'discount' and total_amount = -(unit_amount * quantity)) or
    (kind <> 'discount' and total_amount = unit_amount * quantity)
  )
);
create index order_lines_order_idx on booking.order_lines (order_id, id);

create function booking.validate_checkout_quote_transition()
returns trigger
language plpgsql
set search_path = pg_catalog, booking
as $$
begin
  if tg_op = 'DELETE' then raise exception 'Checkout quote history must be retained'; end if;
  if (to_jsonb(old) - 'status' - 'updated_at') is distinct from
     (to_jsonb(new) - 'status' - 'updated_at') then
    raise exception 'Checkout quote snapshots are immutable';
  end if;
  if old.status <> 'active' or new.status <> 'used' then
    raise exception 'Invalid checkout quote transition';
  end if;
  return new;
end;
$$;

create function booking.validate_order_transition()
returns trigger
language plpgsql
set search_path = pg_catalog, booking
as $$
begin
  if tg_op = 'DELETE' then raise exception 'Order history must be retained'; end if;
  if (to_jsonb(old) - 'status' - 'updated_at') is distinct from
     (to_jsonb(new) - 'status' - 'updated_at') then
    raise exception 'Order identity, ownership and price snapshot are immutable';
  end if;

  if (old.status = 'awaiting_payment' and new.status not in ('cancelled', 'expired', 'paid', 'reconciliation'))
    or (old.status = 'paid' and new.status not in ('confirmed', 'reconciliation'))
    or (old.status = 'reconciliation' and new.status <> 'confirmed')
    or (old.status in ('cancelled', 'expired') and new.status <> 'reconciliation') then
    raise exception 'Invalid order state transition';
  end if;
  if old.status not in ('awaiting_payment', 'paid', 'reconciliation', 'cancelled', 'expired') then
    raise exception 'A terminal order state cannot change';
  end if;
  return new;
end;
$$;

create function booking.validate_snapshot_total()
returns trigger
language plpgsql
set search_path = pg_catalog, booking
as $$
declare
  line_count integer;
  currency_mismatches integer;
  lines_total numeric;
  snapshot_total numeric;
  snapshot_currency char(3);
begin
  if tg_table_name = 'orders' then
    select total_amount, currency into snapshot_total, snapshot_currency
      from booking.orders where id = new.id;
    select count(*), coalesce(sum(total_amount), 0),
      count(*) filter (where currency <> snapshot_currency)
      into line_count, lines_total, currency_mismatches
      from booking.order_lines where order_id = new.id;
  else
    select total_amount, currency into snapshot_total, snapshot_currency
      from booking.checkout_quotes where id = new.id;
    select count(*), coalesce(sum(total_amount), 0),
      count(*) filter (where currency <> snapshot_currency)
      into line_count, lines_total, currency_mismatches
      from booking.checkout_quote_lines where quote_id = new.id;
  end if;
  if line_count = 0 or lines_total <> snapshot_total or currency_mismatches > 0 then
    raise exception 'Snapshot total and currency must match immutable lines';
  end if;
  return null;
end;
$$;

create function booking.reject_snapshot_line_mutation()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  raise exception 'Order and checkout quote lines are immutable';
end;
$$;

create trigger checkout_quotes_validate_update
  before update or delete on booking.checkout_quotes
  for each row execute function booking.validate_checkout_quote_transition();
create trigger orders_validate_update
  before update or delete on booking.orders
  for each row execute function booking.validate_order_transition();
create constraint trigger checkout_quote_total_valid
  after insert on booking.checkout_quotes
  deferrable initially deferred
  for each row execute function booking.validate_snapshot_total();
create constraint trigger order_total_valid
  after insert on booking.orders
  deferrable initially deferred
  for each row execute function booking.validate_snapshot_total();
create trigger checkout_quote_lines_append_only
  before update or delete on booking.checkout_quote_lines
  for each row execute function booking.reject_snapshot_line_mutation();
create trigger checkout_quote_lines_no_truncate
  before truncate on booking.checkout_quote_lines
  for each statement execute function booking.reject_snapshot_line_mutation();
create trigger order_lines_append_only
  before update or delete on booking.order_lines
  for each row execute function booking.reject_snapshot_line_mutation();
create trigger order_lines_no_truncate
  before truncate on booking.order_lines
  for each statement execute function booking.reject_snapshot_line_mutation();

alter table booking.hold_events_outbox
  drop constraint hold_events_outbox_event_type_check;
alter table booking.hold_events_outbox
  add constraint booking_events_event_type_check
  check (event_type in (
    'seat_hold.created', 'seat_hold.released', 'seat_hold.expired',
    'order.created', 'order.cancelled', 'order.expired'
  ));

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
grant select on booking.concession_prices to cineverse_booking_runtime;
grant select, insert on booking.checkout_quotes to cineverse_booking_runtime;
grant update (status, updated_at) on booking.checkout_quotes to cineverse_booking_runtime;
grant select, insert on booking.checkout_quote_lines to cineverse_booking_runtime;
grant select, insert on booking.orders to cineverse_booking_runtime;
grant update (status, updated_at) on booking.orders to cineverse_booking_runtime;
grant select, insert on booking.order_lines to cineverse_booking_runtime;
grant select, insert on booking.hold_events_outbox to cineverse_booking_runtime;
revoke all on all sequences in schema booking from public, cineverse_booking_runtime;
revoke all on function booking.protect_published_concession_price() from public;
revoke all on function booking.validate_checkout_quote_transition() from public;
revoke all on function booking.validate_order_transition() from public;
revoke all on function booking.validate_snapshot_total() from public;
revoke all on function booking.reject_snapshot_line_mutation() from public;

commit;
