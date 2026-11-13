begin;
set local role cineverse_booking_owner;

-- Staff management of concession price versions and promotion terms.
--
-- Lifecycle for both offer kinds: draft (editable, deletable) -> published (terms immutable)
-- -> archived (immutable). Runtime writes must come from a verified staff command that binds
-- cineverse.actor_id / cineverse.permission locally (see withStaffCommand); every staff change
-- is written to booking.offer_audit_log by a security-definer trigger.

alter table booking.concession_prices
  add column updated_at timestamptz not null default now(),
  add column archived_at timestamptz;
alter table booking.promotion_campaigns
  add column updated_at timestamptz not null default now(),
  add column archived_at timestamptz;

create index concession_prices_staff_list_idx
  on booking.concession_prices (created_at desc, id desc);
create index promotion_campaigns_staff_list_idx
  on booking.promotion_campaigns (created_at desc, id desc);
create index orders_staff_created_idx on booking.orders (created_at desc, id desc);

-- Published concession prices stay immutable, with two narrow exceptions used when a newer
-- version is published: the older version may be archived, or its valid_until may be shortened
-- (closed) so the two windows never overlap. Only drafts may be deleted.
create or replace function booking.protect_published_concession_price()
returns trigger
language plpgsql
set search_path = pg_catalog, booking
as $$
begin
  if tg_op = 'DELETE' then
    if old.status <> 'draft' then
      raise exception 'Only draft concession prices can be deleted';
    end if;
    return old;
  end if;
  if old.status = 'published' then
    if new.status = 'archived' then
      if new.archived_at is null or
         (to_jsonb(old) - 'status' - 'archived_at' - 'updated_at') is distinct from
         (to_jsonb(new) - 'status' - 'archived_at' - 'updated_at') then
        raise exception 'Published concession prices are immutable; publish a new version';
      end if;
    elsif new.status = 'published' then
      if (to_jsonb(old) - 'valid_until' - 'updated_at') is distinct from
         (to_jsonb(new) - 'valid_until' - 'updated_at') or
         new.valid_until is null or
         (old.valid_until is not null and new.valid_until > old.valid_until) then
        raise exception 'Published concession prices are immutable; publish a new version';
      end if;
    else
      raise exception 'Published concession prices are immutable; publish a new version';
    end if;
  elsif old.status = 'archived' then
    raise exception 'Archived concession prices are immutable';
  elsif new.status not in ('draft', 'published') then
    raise exception 'Invalid concession price transition: % to %', old.status, new.status;
  end if;
  return new;
end;
$$;

-- Promotion terms: drafts are editable/deletable; published terms only change status to
-- archived (and checkout counters); archived records only change counters.
create or replace function booking.protect_published_promotion()
returns trigger
language plpgsql
set search_path = pg_catalog, booking
as $$
begin
  if tg_op = 'DELETE' then
    if old.status = 'draft' and old.reservation_count = 0 and old.redemption_count = 0 then
      return old;
    end if;
    raise exception 'Promotion history must be retained';
  end if;
  if old.status = 'draft' and new.status not in ('draft', 'published') then
    raise exception 'Invalid promotion transition: % to %', old.status, new.status;
  end if;
  if old.status = 'published' then
    if new.status not in ('published', 'archived') or
       (new.status = 'archived' and new.archived_at is null) or
       (to_jsonb(old) - 'status' - 'reservation_count' - 'redemption_count' - 'archived_at' - 'updated_at')
         is distinct from
       (to_jsonb(new) - 'status' - 'reservation_count' - 'redemption_count' - 'archived_at' - 'updated_at') then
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

create table booking.offer_audit_log (
  id bigint generated always as identity primary key,
  entity_type text not null check (entity_type in ('concession_price', 'promotion_campaign')),
  entity_id uuid not null,
  action text not null check (action in ('created', 'updated', 'deleted', 'published', 'archived', 'superseded')),
  from_status text check (from_status is null or from_status in ('draft', 'published', 'archived')),
  to_status text check (to_status is null or to_status in ('draft', 'published', 'archived')),
  version integer not null check (version > 0),
  changed_fields text[] not null default '{}',
  actor_id uuid,
  permission_name text check (permission_name is null or permission_name ~ '^[a-z]+(\.[a-z_]+)+$'),
  request_id uuid,
  occurred_at timestamptz not null default clock_timestamp()
);
create index offer_audit_log_entity_idx
  on booking.offer_audit_log (entity_type, entity_id, occurred_at desc, id desc);

create table booking.staff_idempotency (
  staff_id uuid not null,
  key_hash text not null check (key_hash ~ '^[a-f0-9]{64}$'),
  request_fingerprint text not null check (request_fingerprint ~ '^[a-f0-9]{64}$'),
  entity_type text not null check (entity_type in ('concession_price', 'promotion_campaign')),
  entity_id uuid not null,
  action text not null check (action in (
    'created', 'updated', 'deleted', 'published', 'archived', 'revised'
  )),
  created_at timestamptz not null default clock_timestamp(),
  primary key (staff_id, key_hash)
);
create index booking_staff_idempotency_created_idx on booking.staff_idempotency (created_at);

-- Runtime (application) writes must carry a verified staff context and the matching permission.
-- Migrations and seeds (running as the owner role) are unaffected; checkout counter updates on
-- promotions are not staff changes and pass through.
create function booking.enforce_offer_staff_context()
returns trigger
language plpgsql
set search_path = pg_catalog, booking
as $$
declare
  actor text;
  command_permission text;
  required_permission text;
begin
  if session_user::text <> 'cineverse_booking_runtime' then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;
  if tg_table_name = 'promotion_campaigns' and tg_op = 'UPDATE' and
     (to_jsonb(old) - 'reservation_count' - 'redemption_count') =
     (to_jsonb(new) - 'reservation_count' - 'redemption_count') then
    return new;
  end if;
  actor := nullif(current_setting('cineverse.actor_id', true), '');
  command_permission := nullif(current_setting('cineverse.permission', true), '');
  if actor is null then
    raise exception 'Offer changes require a verified staff actor';
  end if;
  if tg_op = 'INSERT' then
    if new.status <> 'draft' then raise exception 'New offers must start as drafts'; end if;
    required_permission := 'booking.offers.manage';
  elsif tg_op = 'DELETE' then
    required_permission := 'booking.offers.manage';
  elsif new.status is distinct from old.status or old.status = 'published' then
    required_permission := 'booking.offers.publish';
  else
    required_permission := 'booking.offers.manage';
  end if;
  if command_permission is distinct from required_permission then
    raise exception 'Offer change requires permission %', required_permission;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

create function booking.audit_offer_change()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, booking
as $$
declare
  change_action text;
  changed text[];
  row_id uuid;
  row_version integer;
  previous_status text;
  next_status text;
begin
  if tg_op = 'INSERT' then
    change_action := 'created';
    row_id := new.id; row_version := new.version; next_status := new.status;
    changed := '{}';
  elsif tg_op = 'DELETE' then
    change_action := 'deleted';
    row_id := old.id; row_version := old.version; previous_status := old.status;
    changed := '{}';
  else
    row_id := new.id; row_version := new.version;
    previous_status := old.status; next_status := new.status;
    select coalesce(array_agg(key order by key), '{}') into changed
    from jsonb_each(to_jsonb(new)) as fresh(key, value)
    where key not in ('updated_at', 'reservation_count', 'redemption_count')
      and (to_jsonb(old) -> key) is distinct from value;
    if cardinality(changed) = 0 then return null; end if;
    change_action := case
      when old.status = 'draft' and new.status = 'published' then 'published'
      when new.status = 'archived' and old.status <> 'archived' then 'archived'
      when old.status = 'published' and new.status = 'published' then 'superseded'
      else 'updated'
    end;
  end if;

  insert into booking.offer_audit_log
    (entity_type, entity_id, action, from_status, to_status, version, changed_fields,
     actor_id, permission_name, request_id)
  values (
    case tg_table_name when 'concession_prices' then 'concession_price' else 'promotion_campaign' end,
    row_id, change_action, previous_status, next_status, row_version, changed,
    nullif(current_setting('cineverse.actor_id', true), '')::uuid,
    nullif(current_setting('cineverse.permission', true), ''),
    nullif(current_setting('cineverse.request_id', true), '')::uuid
  );
  return null;
end;
$$;

create trigger concession_prices_staff_context
  before insert or update or delete on booking.concession_prices
  for each row execute function booking.enforce_offer_staff_context();
create trigger promotion_campaigns_staff_context
  before insert or update or delete on booking.promotion_campaigns
  for each row execute function booking.enforce_offer_staff_context();
create trigger concession_prices_audit
  after insert or update or delete on booking.concession_prices
  for each row execute function booking.audit_offer_change();
create trigger promotion_campaigns_audit
  after insert or update or delete on booking.promotion_campaigns
  for each row execute function booking.audit_offer_change();

-- Row-level policies for staff promotion drafts (counter policy for published/archived exists).
create policy booking_runtime_promotion_draft_insert
  on booking.promotion_campaigns for insert to cineverse_booking_runtime
  with check (status = 'draft' and reservation_count = 0 and redemption_count = 0);
create policy booking_runtime_promotion_draft_update
  on booking.promotion_campaigns for update to cineverse_booking_runtime
  using (status = 'draft')
  with check (status in ('draft', 'published'));
create policy booking_runtime_promotion_draft_delete
  on booking.promotion_campaigns for delete to cineverse_booking_runtime
  using (status = 'draft');

revoke all on booking.offer_audit_log, booking.staff_idempotency from public;
revoke all on function booking.enforce_offer_staff_context() from public;
revoke all on function booking.audit_offer_change() from public;

grant insert (code, locale, version, label, amount, currency, valid_from, valid_until,
  source_owner, source_reference)
  on booking.concession_prices to cineverse_booking_runtime;
grant update (label, amount, currency, valid_from, valid_until, source_owner, source_reference,
  status, published_at, archived_at, updated_at)
  on booking.concession_prices to cineverse_booking_runtime;
grant delete on booking.concession_prices to cineverse_booking_runtime;

grant insert (code_hash, version, locale, label, currency, discount_type, discount_value,
  maximum_discount, minimum_ticket_subtotal, maximum_redemptions, maximum_per_member,
  valid_from, valid_until, funding_owner, source_owner, source_reference)
  on booking.promotion_campaigns to cineverse_booking_runtime;
grant update (code_hash, version, label, currency, discount_type, discount_value,
  maximum_discount, minimum_ticket_subtotal, maximum_redemptions, maximum_per_member,
  valid_from, valid_until, funding_owner, source_owner, source_reference,
  status, published_at, archived_at, updated_at)
  on booking.promotion_campaigns to cineverse_booking_runtime;
grant delete on booking.promotion_campaigns to cineverse_booking_runtime;

grant select on booking.offer_audit_log to cineverse_booking_runtime;
grant select, insert on booking.staff_idempotency to cineverse_booking_runtime;

reset role;
commit;
