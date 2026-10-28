begin;
set local role cineverse_identity_owner;

alter table identity.stars_ledger
  drop constraint stars_ledger_points_delta_check;
alter table identity.stars_ledger
  add constraint stars_ledger_points_delta_check
  check (
    (entry_type = 'capture' and points_delta = 0) or
    (entry_type <> 'capture' and points_delta <> 0)
  );

create table identity.stars_reservations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references identity.membership_accounts (user_id) on delete restrict,
  order_id uuid not null,
  points integer not null check (points between 1 and 1000000),
  status text not null default 'reserved' check (status in ('reserved', 'captured', 'released')),
  request_fingerprint char(64) not null,
  reserve_idempotency_key text not null check (char_length(reserve_idempotency_key) between 16 and 128),
  capture_idempotency_key text check (capture_idempotency_key is null or char_length(capture_idempotency_key) between 16 and 128),
  release_idempotency_key text check (release_idempotency_key is null or char_length(release_idempotency_key) between 16 and 128),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, order_id),
  unique (user_id, reserve_idempotency_key),
  unique (user_id, capture_idempotency_key),
  unique (user_id, release_idempotency_key)
);
create index stars_reservations_user_status_idx
  on identity.stars_reservations (user_id, status, created_at desc);

create function identity.validate_stars_reservation_transition()
returns trigger
language plpgsql
set search_path = pg_catalog, identity
as $$
begin
  if tg_op = 'DELETE' then raise exception 'Stars reservation history must be retained'; end if;
  if (to_jsonb(old) - 'status' - 'capture_idempotency_key' - 'release_idempotency_key' - 'updated_at') is distinct from
     (to_jsonb(new) - 'status' - 'capture_idempotency_key' - 'release_idempotency_key' - 'updated_at') then
    raise exception 'Stars reservation identity and amount are immutable';
  end if;
  if old.status <> 'reserved' or new.status not in ('captured', 'released') then
    raise exception 'Invalid Stars reservation transition';
  end if;
  if new.status = 'captured' and (new.capture_idempotency_key is null or new.release_idempotency_key is not null) then
    raise exception 'Captured Stars reservations require only a capture key';
  end if;
  if new.status = 'released' and (new.release_idempotency_key is null or new.capture_idempotency_key is not null) then
    raise exception 'Released Stars reservations require only a release key';
  end if;
  return new;
end;
$$;

create trigger stars_reservations_guard_update
  before update or delete on identity.stars_reservations
  for each row execute function identity.validate_stars_reservation_transition();

alter table identity.stars_reservations enable row level security;
create policy identity_runtime_stars_reservations
  on identity.stars_reservations for all to cineverse_identity_runtime
  using (true) with check (true);

revoke all on identity.stars_reservations from public;
grant select, insert on identity.stars_reservations to cineverse_identity_runtime;
grant update (status, capture_idempotency_key, release_idempotency_key, updated_at)
  on identity.stars_reservations to cineverse_identity_runtime;
revoke all on function identity.validate_stars_reservation_transition() from public;

commit;
