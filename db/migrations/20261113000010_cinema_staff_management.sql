begin;

set local role cineverse_cinema_owner;

-- Staff management for the Cinema owner service.
--
-- * Optimistic-concurrency timestamps on every lifecycle table.
-- * Published cities/venues/auditoriums/ticket classes may change descriptive columns only
--   (name/address/phone/website_url/label); status, slug, keys and relations stay immutable.
-- * Never-published drafts may be hard-deleted inside a verified staff command; foreign keys
--   (on delete restrict) still block deletion of anything referenced.
-- * Audit rows record staff edits, deletions, permission, request and reason context.
-- * The runtime role gets column-scoped INSERT/UPDATE and guarded DELETE grants.

alter table cinema.auditoriums add column updated_at timestamptz not null default now();
alter table cinema.auditorium_layouts add column updated_at timestamptz not null default now();
alter table cinema.ticket_classes add column created_at timestamptz not null default now();
alter table cinema.ticket_classes add column updated_at timestamptz not null default now();
alter table cinema.pricing_rules add column updated_at timestamptz not null default now();

create index sessions_auditorium_time_idx on cinema.sessions (auditorium_id, starts_at, ends_at);
create index sessions_start_idx on cinema.sessions (starts_at, id);

alter table cinema.audit_log drop constraint audit_log_action_check;
alter table cinema.audit_log add constraint audit_log_action_check
  check (action in (
    'created', 'updated', 'deleted', 'submitted', 'changes_requested', 'published', 'archived', 'reopened'
  ));
alter table cinema.audit_log
  add column permission_name text check (permission_name is null or permission_name ~ '^[a-z]+(\.[a-z_]+)+$'),
  add column reason_code text check (reason_code is null or reason_code ~ '^[A-Za-z0-9._:-]{1,80}$'),
  add column request_id uuid;

alter table cinema.session_state_audit
  add column reason_code text check (reason_code is null or reason_code ~ '^[A-Za-z0-9._:-]{1,80}$'),
  add column request_id uuid;

create table cinema.staff_idempotency (
  staff_id uuid not null,
  key_hash text not null check (key_hash ~ '^[a-f0-9]{64}$'),
  request_fingerprint text not null check (request_fingerprint ~ '^[a-f0-9]{64}$'),
  entity_type text not null check (entity_type in (
    'cities', 'venues', 'auditoriums', 'auditorium_layouts', 'sessions', 'ticket_classes', 'pricing_rules'
  )),
  entity_id uuid not null,
  operation text not null check (operation ~ '^[a-z_.]{1,80}$'),
  created_at timestamptz not null default clock_timestamp(),
  primary key (staff_id, key_hash)
);
create index cinema_staff_idempotency_created_idx on cinema.staff_idempotency (created_at);

create or replace function cinema.audit_context_uuid(setting_name text)
returns uuid
language plpgsql
stable
set search_path = pg_catalog
as $$
declare
  raw text;
begin
  raw := nullif(current_setting(setting_name, true), '');
  if raw is null or raw !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return null;
  end if;
  return raw::uuid;
end;
$$;

create or replace function cinema.audit_publication_transition()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, cinema
as $$
declare
  previous_status text;
  next_status text;
  change_action text;
begin
  if tg_op = 'INSERT' then
    previous_status := null;
    next_status := new.status;
    if next_status <> 'draft' then raise exception 'New cinema records must start in draft'; end if;
    change_action := 'created';
  elsif old.status is distinct from new.status then
    previous_status := old.status;
    next_status := new.status;
    if not (
      (previous_status = 'draft' and next_status = 'in_review') or
      (previous_status = 'in_review' and next_status in ('draft', 'changes_requested', 'published')) or
      (previous_status = 'changes_requested' and next_status in ('draft', 'in_review')) or
      (previous_status = 'published' and next_status = 'archived')
    ) then
      raise exception 'Invalid cinema publication transition: % to %', previous_status, next_status;
    end if;
    change_action := case next_status
      when 'in_review' then 'submitted'
      when 'changes_requested' then 'changes_requested'
      when 'published' then 'published'
      when 'archived' then 'archived'
      else 'reopened'
    end;
  else
    return new;
  end if;

  insert into cinema.audit_log
    (entity_type, entity_id, action, from_status, to_status, actor_id, permission_name, reason_code, request_id)
  values (
    tg_table_name, new.id, change_action, previous_status, next_status,
    cinema.audit_context_uuid('cineverse.actor_id'),
    nullif(current_setting('cineverse.permission', true), ''),
    nullif(current_setting('cineverse.reason_code', true), ''),
    cinema.audit_context_uuid('cineverse.request_id')
  );
  return new;
end;
$$;

create or replace function cinema.audit_session_sales_state()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, cinema
as $$
begin
  if old.sales_state is not distinct from new.sales_state then return new; end if;
  insert into cinema.session_state_audit (session_id, from_state, to_state, actor_id, reason_code, request_id)
  values (
    new.id, old.sales_state, new.sales_state,
    cinema.audit_context_uuid('cineverse.actor_id'),
    nullif(current_setting('cineverse.reason_code', true), ''),
    cinema.audit_context_uuid('cineverse.request_id')
  );
  return new;
end;
$$;

create or replace function cinema.bump_publication_revision()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, cinema
as $$
begin
  update cinema.publication_revision set revision = revision + 1, updated_at = now() where singleton;
  return null;
end;
$$;

create or replace function cinema.protect_published_record()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
declare
  descriptive_columns text[] := array['name', 'address', 'phone', 'website_url', 'label', 'updated_at'];
begin
  if tg_op = 'DELETE' then
    -- Only never-published drafts may be removed, and only inside a verified staff command.
    if old.status = 'draft' and old.published_at is null
       and nullif(current_setting('cineverse.permission', true), '') is not null
       and nullif(current_setting('cineverse.actor_id', true), '') is not null then
      return old;
    end if;
    raise exception 'Cinema records must be archived instead of deleted';
  end if;
  if old.status = 'archived' then raise exception 'Archived cinema records are immutable'; end if;
  if old.status = 'published' then
    -- Nested checks: plpgsql cannot resolve old.sales_state on tables without that column.
    if tg_table_name = 'sessions' and new.status = 'published'
       and (to_jsonb(old) ->> 'sales_state') is distinct from (to_jsonb(new) ->> 'sales_state') then
      if not (
        (to_jsonb(old) ->> 'sales_state' = 'open' and to_jsonb(new) ->> 'sales_state' in ('closed', 'cancelled')) or
        (to_jsonb(old) ->> 'sales_state' = 'closed' and to_jsonb(new) ->> 'sales_state' = 'cancelled') or
        (to_jsonb(old) ->> 'sales_state' = 'closed' and to_jsonb(new) ->> 'sales_state' = 'open'
          and (to_jsonb(new) ->> 'starts_at')::timestamptz > now())
      ) then
        raise exception 'Invalid published session sales-state transition';
      end if;
      if (to_jsonb(old) - 'sales_state' - 'updated_at') is distinct from
         (to_jsonb(new) - 'sales_state' - 'updated_at') then
        raise exception 'Changing a session sales state cannot change its schedule';
      end if;
      return new;
    end if;
    if new.status = 'published'
       and tg_table_name in ('cities', 'venues', 'auditoriums', 'ticket_classes') then
      if (to_jsonb(old) - descriptive_columns) is distinct from (to_jsonb(new) - descriptive_columns) then
        raise exception 'Only descriptive fields of a published cinema record can change';
      end if;
      return new;
    end if;
    if new.status <> 'archived' then raise exception 'Published cinema records must be archived before replacement'; end if;
    if (to_jsonb(old) - 'status' - 'updated_at') is distinct from
       (to_jsonb(new) - 'status' - 'updated_at') then
      raise exception 'Archiving a published cinema record cannot change its content';
    end if;
  end if;
  return new;
end;
$$;

create function cinema.audit_staff_change()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, cinema
as $$
begin
  if tg_op = 'UPDATE' then
    if old.status is distinct from new.status then return null; end if;
    if (to_jsonb(old) - 'updated_at' - 'sales_state') is not distinct from
       (to_jsonb(new) - 'updated_at' - 'sales_state') then
      return null;
    end if;
    insert into cinema.audit_log
      (entity_type, entity_id, action, from_status, to_status, actor_id, permission_name, reason_code, request_id)
    values (
      tg_table_name, new.id, 'updated', old.status, new.status,
      cinema.audit_context_uuid('cineverse.actor_id'),
      nullif(current_setting('cineverse.permission', true), ''),
      nullif(current_setting('cineverse.reason_code', true), ''),
      cinema.audit_context_uuid('cineverse.request_id')
    );
    return null;
  end if;
  insert into cinema.audit_log
    (entity_type, entity_id, action, from_status, to_status, actor_id, permission_name, reason_code, request_id)
  values (
    tg_table_name, old.id, 'deleted', old.status, 'deleted',
    cinema.audit_context_uuid('cineverse.actor_id'),
    nullif(current_setting('cineverse.permission', true), ''),
    nullif(current_setting('cineverse.reason_code', true), ''),
    cinema.audit_context_uuid('cineverse.request_id')
  );
  return null;
end;
$$;

create trigger cities_staff_audit after update or delete on cinema.cities
  for each row execute function cinema.audit_staff_change();
create trigger venues_staff_audit after update or delete on cinema.venues
  for each row execute function cinema.audit_staff_change();
create trigger auditoriums_staff_audit after update or delete on cinema.auditoriums
  for each row execute function cinema.audit_staff_change();
create trigger layouts_staff_audit after update or delete on cinema.auditorium_layouts
  for each row execute function cinema.audit_staff_change();
create trigger sessions_staff_audit after update or delete on cinema.sessions
  for each row execute function cinema.audit_staff_change();
create trigger ticket_classes_staff_audit after update or delete on cinema.ticket_classes
  for each row execute function cinema.audit_staff_change();
create trigger pricing_rules_staff_audit after update or delete on cinema.pricing_rules
  for each row execute function cinema.audit_staff_change();

-- Venue gallery management.
-- * Media rights changes are audited by a definer trigger (runtime cannot write audit tables).
-- * Gallery links of a *published* venue may change inside a verified staff command, because the
--   public site only renders assets whose rights are approved and in their validity window.
--   Contacts/facilities of published venues and anything under archived venues stay immutable.
create or replace function cinema.audit_media_rights_change()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, cinema
as $$
begin
  if tg_op = 'DELETE' then raise exception 'Cinema media rights records must be retained'; end if;
  if tg_op = 'UPDATE' and (to_jsonb(old) is not distinct from to_jsonb(new)) then return new; end if;
  insert into cinema.media_rights_audit (asset_id, action, from_status, to_status, actor_id)
  values (
    new.id,
    case when tg_op = 'INSERT' then 'registered' else 'updated' end,
    case when tg_op = 'INSERT' then null else old.rights_status end,
    new.rights_status,
    cinema.audit_context_uuid('cineverse.actor_id')
  );
  return new;
end;
$$;

create or replace function cinema.guard_published_relation_mutation()
returns trigger
language plpgsql
set search_path = pg_catalog, cinema
as $$
declare
  parent_status text;
  staff_command boolean := nullif(current_setting('cineverse.permission', true), '') is not null
    and nullif(current_setting('cineverse.actor_id', true), '') is not null;
begin
  if tg_op in ('UPDATE', 'DELETE') then
    select status into parent_status from cinema.venues where id = old.venue_id;
    if parent_status = 'archived' or (parent_status = 'published'
       and not (tg_table_name = 'venue_gallery' and staff_command)) then
      raise exception 'Relations of published cinema records are immutable';
    end if;
  end if;
  if tg_op <> 'DELETE' then
    select status into parent_status from cinema.venues where id = new.venue_id;
    if parent_status = 'archived' or (parent_status = 'published'
       and not (tg_table_name = 'venue_gallery' and staff_command)) then
      raise exception 'Relations of published cinema records are immutable';
    end if;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

-- Records one audited gallery change against the venue (actor/request come from the command).
create function cinema.record_venue_gallery_change(p_venue_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = pg_catalog, cinema
as $$
declare
  venue_status text;
begin
  if nullif(current_setting('cineverse.actor_id', true), '') is null then
    raise exception 'Gallery changes require a staff command';
  end if;
  if p_reason !~ '^gallery\.[a-z_]{1,40}$' then raise exception 'Invalid gallery change reason'; end if;
  select status into venue_status from cinema.venues where id = p_venue_id;
  if venue_status is null then raise exception 'Venue not found'; end if;
  insert into cinema.audit_log
    (entity_type, entity_id, action, from_status, to_status, actor_id, permission_name, reason_code, request_id)
  values (
    'venues', p_venue_id, 'updated', venue_status, venue_status,
    cinema.audit_context_uuid('cineverse.actor_id'),
    nullif(current_setting('cineverse.permission', true), ''),
    p_reason,
    cinema.audit_context_uuid('cineverse.request_id')
  );
end;
$$;

revoke all on function cinema.audit_media_rights_change() from public;
revoke all on function cinema.guard_published_relation_mutation() from public;
revoke all on function cinema.record_venue_gallery_change(uuid, text) from public;
grant execute on function cinema.record_venue_gallery_change(uuid, text) to cineverse_cinema_runtime;

grant insert (bucket_id, object_path, alt_text, media_type, rights_owner, license_reference, rights_start, rights_end)
  on cinema.venue_media_assets to cineverse_cinema_runtime;
grant update (alt_text, rights_status, rights_owner, license_reference, rights_start, rights_end)
  on cinema.venue_media_assets to cineverse_cinema_runtime;
grant insert (venue_id, asset_id, position), update (position), delete
  on cinema.venue_gallery to cineverse_cinema_runtime;

revoke all on function cinema.audit_context_uuid(text) from public;
revoke all on function cinema.audit_staff_change() from public;
revoke all on function cinema.audit_publication_transition() from public;
revoke all on function cinema.audit_session_sales_state() from public;
revoke all on function cinema.bump_publication_revision() from public;
revoke all on function cinema.protect_published_record() from public;
revoke all on cinema.staff_idempotency from public;

grant insert (slug, name, timezone, country_code, source_owner, source_reference)
  on cinema.cities to cineverse_cinema_runtime;
grant update (slug, name, timezone, country_code, source_owner, source_reference, status, published_at, updated_at)
  on cinema.cities to cineverse_cinema_runtime;

grant insert (city_id, slug, name, address, phone, website_url, source_owner, source_reference)
  on cinema.venues to cineverse_cinema_runtime;
grant update (
  city_id, slug, name, address, phone, website_url, source_owner, source_reference,
  status, published_at, updated_at
) on cinema.venues to cineverse_cinema_runtime;

grant insert (venue_id, kind, label, value, position), delete
  on cinema.venue_contacts to cineverse_cinema_runtime;
grant insert (slug, locale, name) on cinema.facilities to cineverse_cinema_runtime;
grant insert (venue_id, facility_slug, locale), delete
  on cinema.venue_facilities to cineverse_cinema_runtime;

grant insert (venue_id, code, name, source_owner, source_reference)
  on cinema.auditoriums to cineverse_cinema_runtime;
grant update (code, name, source_owner, source_reference, status, published_at, updated_at)
  on cinema.auditoriums to cineverse_cinema_runtime;

grant insert (auditorium_id, version, layout, seat_count, source_owner, source_reference)
  on cinema.auditorium_layouts to cineverse_cinema_runtime;
grant update (layout, seat_count, source_owner, source_reference, status, published_at, updated_at)
  on cinema.auditorium_layouts to cineverse_cinema_runtime;

grant insert (
  movie_slug, venue_id, auditorium_id, layout_version, format_slug, starts_at, ends_at,
  source_owner, source_reference
) on cinema.sessions to cineverse_cinema_runtime;
grant update (
  movie_slug, venue_id, auditorium_id, layout_version, format_slug, starts_at, ends_at,
  sales_state, source_owner, source_reference, status, published_at, updated_at
) on cinema.sessions to cineverse_cinema_runtime;

grant insert (slug, locale, label, source_owner, source_reference)
  on cinema.ticket_classes to cineverse_cinema_runtime;
grant update (slug, locale, label, source_owner, source_reference, status, published_at, updated_at)
  on cinema.ticket_classes to cineverse_cinema_runtime;

grant insert (
  version, venue_id, ticket_class_id, format_slug, day_of_week, starts_local_time, ends_local_time,
  valid_from, valid_until, priority, amount, fee_amount, currency, source_owner, source_reference
) on cinema.pricing_rules to cineverse_cinema_runtime;
grant update (
  venue_id, ticket_class_id, format_slug, day_of_week, starts_local_time, ends_local_time,
  valid_from, valid_until, priority, amount, fee_amount, currency, source_owner, source_reference,
  status, published_at, updated_at
) on cinema.pricing_rules to cineverse_cinema_runtime;

-- Deletion is limited by protect_published_record() to never-published drafts in a staff command.
grant delete on cinema.cities, cinema.venues, cinema.auditoriums, cinema.auditorium_layouts,
  cinema.sessions, cinema.ticket_classes, cinema.pricing_rules to cineverse_cinema_runtime;

grant select, insert on cinema.staff_idempotency to cineverse_cinema_runtime;

reset role;

commit;
