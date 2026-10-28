begin;

alter table booking.hold_events_outbox
  add column event_id uuid not null default gen_random_uuid(),
  add column event_version smallint not null default 1 check (event_version > 0),
  add column last_attempt_at timestamptz,
  add column lease_token uuid,
  add column lease_until timestamptz,
  add column dead_lettered_at timestamptz,
  add column last_error_code varchar(80),
  add constraint booking_outbox_lease_pair check ((lease_token is null) = (lease_until is null)),
  add constraint booking_outbox_terminal_state check (not (delivered_at is not null and dead_lettered_at is not null));
create unique index booking_outbox_event_id_idx on booking.hold_events_outbox (event_id);
drop index booking.hold_events_pending_idx;
create index booking_hold_events_pending_idx on booking.hold_events_outbox (next_attempt_at, created_at, id)
  where delivered_at is null and dead_lettered_at is null;

create table booking.inbox_event_receipts (
  event_id uuid primary key,
  event_type text not null check (event_type ~ '^[a-z][a-z0-9]*(?:[._][a-z0-9]+)*$'),
  event_version smallint not null check (event_version > 0),
  aggregate_type text not null check (aggregate_type ~ '^[a-z][a-z0-9_-]*$'),
  aggregate_id text not null check (length(aggregate_id) between 1 and 128),
  event_fingerprint char(64) not null check (event_fingerprint ~ '^[0-9a-f]{64}$'),
  received_at timestamptz not null default clock_timestamp()
);

revoke all on booking.hold_events_outbox, booking.inbox_event_receipts from public;
grant update (attempts, next_attempt_at, delivered_at, last_attempt_at, lease_token, lease_until,
  dead_lettered_at, last_error_code)
  on booking.hold_events_outbox to cineverse_booking_runtime;
grant select, insert on booking.inbox_event_receipts to cineverse_booking_runtime;

alter table retail.outbox
  add column event_id uuid not null default gen_random_uuid(),
  add column event_version smallint not null default 1 check (event_version > 0),
  add column last_attempt_at timestamptz,
  add column lease_token uuid,
  add column lease_until timestamptz,
  add column dead_lettered_at timestamptz,
  add column last_error_code varchar(80),
  add constraint retail_outbox_lease_pair check ((lease_token is null) = (lease_until is null)),
  add constraint retail_outbox_terminal_state check (not (delivered_at is not null and dead_lettered_at is not null));
create unique index retail_outbox_event_id_idx on retail.outbox (event_id);
drop index retail.outbox_pending_idx;
create index retail_outbox_pending_idx on retail.outbox (next_attempt_at, created_at, id)
  where delivered_at is null and dead_lettered_at is null;

create table retail.inbox_event_receipts (
  event_id uuid primary key,
  event_type text not null check (event_type ~ '^[a-z][a-z0-9]*(?:[._][a-z0-9]+)*$'),
  event_version smallint not null check (event_version > 0),
  aggregate_type text not null check (aggregate_type ~ '^[a-z][a-z0-9_-]*$'),
  aggregate_id text not null check (length(aggregate_id) between 1 and 128),
  event_fingerprint char(64) not null check (event_fingerprint ~ '^[0-9a-f]{64}$'),
  received_at timestamptz not null default clock_timestamp()
);

alter table retail.inbox_event_receipts enable row level security;
create policy retail_runtime_inbox_receipts on retail.inbox_event_receipts
  for select to cineverse_retail_runtime using (true);
create policy retail_runtime_inbox_receipts_insert on retail.inbox_event_receipts
  for insert to cineverse_retail_runtime with check (true);
revoke all on retail.outbox, retail.inbox_event_receipts from public;
grant update (attempts, next_attempt_at, delivered_at, last_attempt_at, lease_token, lease_until,
  dead_lettered_at, last_error_code)
  on retail.outbox to cineverse_retail_runtime;
grant select, insert on retail.inbox_event_receipts to cineverse_retail_runtime;

commit;
