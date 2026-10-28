begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'cinema-private',
  'cinema-private',
  false,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
on conflict (id) do nothing;

do $$
begin
  if not exists (
    select 1 from storage.buckets
    where id = 'cinema-private'
      and name = 'cinema-private'
      and public is false
      and file_size_limit = 10485760
      and allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/avif']::text[]
  ) then
    raise exception 'The cinema-private bucket must remain private with approved image limits';
  end if;
end;
$$;

set local role cineverse_cinema_owner;

alter default privileges in schema cinema
  revoke insert, update, delete, truncate, references, trigger on tables from cineverse_cinema_runtime;
alter default privileges in schema cinema
  grant select on tables to cineverse_cinema_runtime;
alter default privileges in schema cinema
  revoke usage, select, update on sequences from cineverse_cinema_runtime;

create table cinema.cities (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 1 and 120),
  timezone text not null check (char_length(timezone) between 1 and 80),
  country_code char(2) not null check (country_code ~ '^[A-Z]{2}$'),
  source_owner text,
  source_reference text,
  status text not null default 'draft'
    check (status in ('draft', 'in_review', 'changes_requested', 'published', 'archived')),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status <> 'published' or (published_at is not null and source_owner is not null and source_reference is not null))
);

create table cinema.venues (
  id uuid primary key default gen_random_uuid(),
  city_id uuid not null references cinema.cities (id) on delete restrict,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 1 and 180),
  address text not null check (char_length(address) between 1 and 500),
  phone text check (phone is null or (char_length(phone) <= 40 and phone ~ '^[+0-9() ./-]+$')),
  website_url text check (website_url is null or (website_url ~ '^https://[^[:space:]]+$' and char_length(website_url) <= 1000)),
  source_owner text,
  source_reference text,
  status text not null default 'draft'
    check (status in ('draft', 'in_review', 'changes_requested', 'published', 'archived')),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status <> 'published' or (published_at is not null and source_owner is not null and source_reference is not null))
);
create index venues_city_name_idx on cinema.venues (city_id, name) where status = 'published';

create table cinema.venue_contacts (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references cinema.venues (id) on delete restrict,
  kind text not null check (kind in ('phone', 'website', 'map')),
  label text not null check (char_length(label) between 1 and 100),
  value text not null check (char_length(value) between 1 and 1000),
  position smallint not null default 0 check (position >= 0),
  unique (venue_id, kind, position),
  check (
    (kind = 'phone' and value ~ '^[+0-9() ./-]+$') or
    (kind in ('website', 'map') and value ~ '^https://[^[:space:]]+$')
  )
);

create table cinema.facilities (
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  locale text not null check (locale ~ '^[a-z]{2}(-[A-Z]{2})?$'),
  name text not null check (char_length(name) between 1 and 120),
  primary key (slug, locale)
);

create table cinema.venue_facilities (
  venue_id uuid not null references cinema.venues (id) on delete restrict,
  facility_slug text not null,
  locale text not null,
  primary key (venue_id, facility_slug, locale),
  foreign key (facility_slug, locale) references cinema.facilities (slug, locale) on delete restrict
);

create table cinema.auditoriums (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references cinema.venues (id) on delete restrict,
  code text not null check (char_length(code) between 1 and 50),
  name text not null check (char_length(name) between 1 and 120),
  status text not null default 'draft'
    check (status in ('draft', 'in_review', 'changes_requested', 'published', 'archived')),
  source_owner text,
  source_reference text,
  published_at timestamptz,
  unique (venue_id, code),
  unique (id, venue_id),
  check (status <> 'published' or (published_at is not null and source_owner is not null and source_reference is not null))
);

create table cinema.auditorium_layouts (
  id uuid not null unique default gen_random_uuid(),
  auditorium_id uuid not null references cinema.auditoriums (id) on delete restrict,
  version integer not null check (version > 0),
  layout jsonb not null check (
    jsonb_typeof(layout) = 'object' and jsonb_typeof(layout -> 'groups') = 'array'
  ),
  seat_count integer not null check (seat_count between 1 and 5000),
  source_owner text,
  source_reference text,
  status text not null default 'draft'
    check (status in ('draft', 'in_review', 'changes_requested', 'published', 'archived')),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (auditorium_id, version),
  check (status <> 'published' or (published_at is not null and source_owner is not null and source_reference is not null))
);

create table cinema.sessions (
  id uuid primary key default gen_random_uuid(),
  version integer not null default 1 check (version > 0),
  movie_slug text not null check (movie_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  venue_id uuid not null,
  auditorium_id uuid not null,
  layout_version integer not null,
  format_slug text not null check (format_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  sales_state text not null default 'closed' check (sales_state in ('open', 'closed', 'cancelled')),
  source_owner text,
  source_reference text,
  status text not null default 'draft'
    check (status in ('draft', 'in_review', 'changes_requested', 'published', 'archived')),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (auditorium_id, venue_id) references cinema.auditoriums (id, venue_id) on delete restrict,
  foreign key (auditorium_id, layout_version) references cinema.auditorium_layouts (auditorium_id, version) on delete restrict,
  unique (venue_id, auditorium_id, starts_at, version),
  check (ends_at > starts_at),
  check (status <> 'published' or (published_at is not null and source_owner is not null and source_reference is not null))
);
create index sessions_published_start_idx on cinema.sessions (starts_at, id)
  where status = 'published' and sales_state = 'open';
create index sessions_movie_start_idx on cinema.sessions (movie_slug, starts_at, id)
  where status = 'published';

create table cinema.venue_media_assets (
  id uuid primary key default gen_random_uuid(),
  bucket_id text not null check (bucket_id = 'cinema-private'),
  object_path text not null check (object_path <> '' and object_path !~ '(^/|(^|/)\.\.?(/|$))'),
  alt_text text not null check (char_length(alt_text) between 1 and 300),
  media_type text not null check (media_type in ('image/jpeg', 'image/png', 'image/webp', 'image/avif')),
  rights_status text not null default 'unverified'
    check (rights_status in ('unverified', 'approved', 'rejected', 'expired')),
  rights_owner text,
  license_reference text,
  rights_start timestamptz,
  rights_end timestamptz,
  created_at timestamptz not null default now(),
  unique (bucket_id, object_path),
  check (rights_end is null or rights_start is null or rights_end > rights_start),
  check (rights_status <> 'approved' or (rights_owner is not null and license_reference is not null))
);

create function cinema.can_read_approved_media(requested_path text)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, cinema
as $$
  select exists (
    select 1 from cinema.venue_media_assets asset
    where asset.bucket_id = 'cinema-private'
      and asset.object_path = requested_path
      and asset.rights_status = 'approved'
      and (asset.rights_start is null or asset.rights_start <= now())
      and (asset.rights_end is null or asset.rights_end > now())
  );
$$;

create table cinema.venue_gallery (
  venue_id uuid not null references cinema.venues (id) on delete restrict,
  asset_id uuid not null references cinema.venue_media_assets (id) on delete restrict,
  position smallint not null default 0 check (position >= 0),
  primary key (venue_id, position),
  unique (venue_id, asset_id)
);

create table cinema.ticket_classes (
  id uuid primary key default gen_random_uuid(),
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  locale text not null check (locale ~ '^[a-z]{2}(-[A-Z]{2})?$'),
  label text not null check (char_length(label) between 1 and 120),
  status text not null default 'draft'
    check (status in ('draft', 'in_review', 'changes_requested', 'published', 'archived')),
  source_owner text,
  source_reference text,
  published_at timestamptz,
  unique (slug, locale),
  check (status <> 'published' or (published_at is not null and source_owner is not null and source_reference is not null))
);

create table cinema.pricing_rules (
  id uuid primary key default gen_random_uuid(),
  version integer not null default 1 check (version > 0),
  venue_id uuid not null references cinema.venues (id) on delete restrict,
  ticket_class_id uuid not null references cinema.ticket_classes (id) on delete restrict,
  format_slug text check (format_slug is null or format_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  day_of_week smallint not null check (day_of_week between 0 and 6),
  starts_local_time time not null,
  ends_local_time time not null,
  valid_from date not null,
  valid_until date,
  priority smallint not null default 0,
  amount bigint not null check (amount > 0),
  fee_amount bigint not null default 0 check (fee_amount >= 0),
  currency text not null default 'VND' check (currency ~ '^[A-Z]{3}$'),
  source_owner text,
  source_reference text,
  status text not null default 'draft'
    check (status in ('draft', 'in_review', 'changes_requested', 'published', 'archived')),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  unique (venue_id, ticket_class_id, format_slug, day_of_week, starts_local_time, version),
  check (ends_local_time > starts_local_time),
  check (valid_until is null or valid_until >= valid_from),
  check (status <> 'published' or (published_at is not null and source_owner is not null and source_reference is not null))
);
create index pricing_rules_lookup_idx on cinema.pricing_rules
  (venue_id, ticket_class_id, day_of_week, valid_from, valid_until)
  where status = 'published';

create table cinema.price_quotes (
  id uuid primary key default gen_random_uuid(),
  idempotency_key text not null unique check (char_length(idempotency_key) between 16 and 128),
  request_fingerprint char(64) not null,
  session_id uuid not null references cinema.sessions (id) on delete restrict,
  session_version integer not null,
  price_versions jsonb not null check (jsonb_typeof(price_versions) = 'array'),
  lines jsonb not null check (jsonb_typeof(lines) = 'array'),
  total_amount numeric(14, 0) not null check (total_amount > 0),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  check (expires_at > created_at and expires_at <= created_at + interval '5 minutes')
);
create index price_quotes_expiry_idx on cinema.price_quotes (expires_at);

create table cinema.audit_log (
  id bigint generated always as identity primary key,
  entity_type text not null,
  entity_id uuid not null,
  action text not null check (action in ('created', 'submitted', 'changes_requested', 'published', 'archived', 'reopened')),
  from_status text,
  to_status text not null,
  actor_id uuid,
  occurred_at timestamptz not null default now()
);
create index cinema_audit_entity_idx on cinema.audit_log (entity_type, entity_id, occurred_at desc);

create table cinema.session_state_audit (
  id bigint generated always as identity primary key,
  session_id uuid not null references cinema.sessions (id) on delete restrict,
  from_state text not null,
  to_state text not null,
  actor_id uuid,
  occurred_at timestamptz not null default now()
);
create index cinema_session_state_audit_idx on cinema.session_state_audit (session_id, occurred_at desc);

create table cinema.media_rights_audit (
  id bigint generated always as identity primary key,
  asset_id uuid not null references cinema.venue_media_assets (id) on delete restrict,
  action text not null check (action in ('registered', 'updated')),
  from_status text,
  to_status text not null,
  actor_id uuid,
  occurred_at timestamptz not null default now()
);
create index cinema_media_rights_audit_asset_idx
  on cinema.media_rights_audit (asset_id, occurred_at desc);

create table cinema.publication_revision (
  singleton boolean primary key default true check (singleton),
  revision bigint not null default 1,
  updated_at timestamptz not null default now()
);
insert into cinema.publication_revision (singleton) values (true);

create function cinema.audit_publication_transition()
returns trigger
language plpgsql
set search_path = pg_catalog, cinema
as $$
declare
  previous_status text;
  next_status text;
  actor text;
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

  actor := nullif(current_setting('cineverse.actor_id', true), '');
  insert into cinema.audit_log (entity_type, entity_id, action, from_status, to_status, actor_id)
  values (tg_table_name, new.id, change_action, previous_status, next_status,
    case when actor is null then null else actor::uuid end);
  return new;
end;
$$;

create function cinema.audit_media_rights_change()
returns trigger
language plpgsql
set search_path = pg_catalog, cinema
as $$
declare
  actor text;
begin
  if tg_op = 'DELETE' then raise exception 'Cinema media rights records must be retained'; end if;
  actor := nullif(current_setting('cineverse.actor_id', true), '');
  insert into cinema.media_rights_audit (asset_id, action, from_status, to_status, actor_id)
  values (
    new.id,
    case when tg_op = 'INSERT' then 'registered' else 'updated' end,
    case when tg_op = 'INSERT' then null else old.rights_status end,
    new.rights_status,
    case when actor is null then null else actor::uuid end
  );
  return new;
end;
$$;

create function cinema.audit_session_sales_state()
returns trigger
language plpgsql
set search_path = pg_catalog, cinema
as $$
declare
  actor text;
begin
  if old.sales_state is not distinct from new.sales_state then return new; end if;
  actor := nullif(current_setting('cineverse.actor_id', true), '');
  insert into cinema.session_state_audit (session_id, from_state, to_state, actor_id)
  values (new.id, old.sales_state, new.sales_state, case when actor is null then null else actor::uuid end);
  return new;
end;
$$;

create function cinema.protect_published_record()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  if tg_op = 'DELETE' then raise exception 'Cinema records must be archived instead of deleted'; end if;
  if old.status = 'archived' then raise exception 'Archived cinema records are immutable'; end if;
  if old.status = 'published' then
    if tg_table_name = 'sessions' and new.status = 'published' and old.sales_state is distinct from new.sales_state then
      if not (
        (old.sales_state = 'open' and new.sales_state in ('closed', 'cancelled')) or
        (old.sales_state = 'closed' and new.sales_state = 'cancelled') or
        (old.sales_state = 'closed' and new.sales_state = 'open' and new.starts_at > now())
      ) then
        raise exception 'Invalid published session sales-state transition';
      end if;
      if (to_jsonb(old) - 'sales_state' - 'updated_at') is distinct from
         (to_jsonb(new) - 'sales_state' - 'updated_at') then
        raise exception 'Changing a session sales state cannot change its schedule';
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

create function cinema.validate_publication_references()
returns trigger
language plpgsql
set search_path = pg_catalog, cinema
as $$
begin
  if new.status <> 'published' then return new; end if;

  if tg_table_name = 'cities' then
    if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.timezone) then
      raise exception 'City timezone is not recognized';
    end if;
  elsif tg_table_name = 'venues' then
    if not exists (select 1 from cinema.cities where id = new.city_id and status = 'published') then
      raise exception 'Venue city must be published first';
    end if;
  elsif tg_table_name = 'auditoriums' then
    if not exists (select 1 from cinema.venues where id = new.venue_id and status = 'published') then
      raise exception 'Auditorium venue must be published first';
    end if;
  elsif tg_table_name = 'auditorium_layouts' then
    if not exists (
      select 1 from cinema.auditoriums
      where id = new.auditorium_id and status = 'published'
    ) then
      raise exception 'Auditorium layout requires a published auditorium';
    end if;
  elsif tg_table_name = 'sessions' then
    if new.starts_at <= now() then raise exception 'A session must start in the future to be published'; end if;
    if not exists (
      select 1
      from cinema.venues venue
      join cinema.cities city on city.id = venue.city_id and city.status = 'published'
      join cinema.auditoriums auditorium on auditorium.venue_id = venue.id and auditorium.status = 'published'
      join cinema.auditorium_layouts layout on layout.auditorium_id = auditorium.id
        and layout.version = new.layout_version and layout.status = 'published'
      where venue.id = new.venue_id and venue.status = 'published'
        and auditorium.id = new.auditorium_id
    ) then
      raise exception 'Session venue, auditorium, city and layout must be published';
    end if;
  elsif tg_table_name = 'pricing_rules' then
    if not exists (select 1 from cinema.venues where id = new.venue_id and status = 'published') then
      raise exception 'Pricing venue must be published first';
    end if;
    if not exists (select 1 from cinema.ticket_classes where id = new.ticket_class_id and status = 'published') then
      raise exception 'Pricing ticket class must be published first';
    end if;
  end if;
  return new;
end;
$$;

create function cinema.guard_published_relation_mutation()
returns trigger
language plpgsql
set search_path = pg_catalog, cinema
as $$
declare
  parent_id uuid;
  parent_status text;
begin
  if tg_op in ('UPDATE', 'DELETE') then
    if tg_table_name = 'venue_facilities' or tg_table_name = 'venue_contacts' or tg_table_name = 'venue_gallery' then
      parent_id := old.venue_id;
      select status into parent_status from cinema.venues where id = parent_id;
    else
      parent_id := old.auditorium_id;
      select status into parent_status from cinema.auditoriums where id = parent_id;
    end if;
    if parent_status in ('published', 'archived') then raise exception 'Relations of published cinema records are immutable'; end if;
  end if;
  if tg_op <> 'DELETE' then
    if tg_table_name = 'venue_facilities' or tg_table_name = 'venue_contacts' or tg_table_name = 'venue_gallery' then
      parent_id := new.venue_id;
      select status into parent_status from cinema.venues where id = parent_id;
    else
      parent_id := new.auditorium_id;
      select status into parent_status from cinema.auditoriums where id = parent_id;
    end if;
    if parent_status in ('published', 'archived') then raise exception 'Relations of published cinema records are immutable'; end if;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

create function cinema.can_read_approved_media(requested_path text)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, cinema
as $$
  select exists (
    select 1 from cinema.venue_media_assets asset
    where asset.bucket_id = 'cinema-private'
      and asset.object_path = requested_path
      and asset.rights_status = 'approved'
      and (asset.rights_start is null or asset.rights_start <= now())
      and (asset.rights_end is null or asset.rights_end > now())
  );
$$;

create function cinema.reject_audit_mutation()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  raise exception 'Cinema audit records are append-only';
end;
$$;

create trigger media_rights_audit
  after insert or update on cinema.venue_media_assets
  for each row execute function cinema.audit_media_rights_change();
create trigger media_assets_retain
  before delete on cinema.venue_media_assets
  for each row execute function cinema.audit_media_rights_change();

create function cinema.bump_publication_revision()
returns trigger
language plpgsql
set search_path = pg_catalog, cinema
as $$
begin
  update cinema.publication_revision set revision = revision + 1, updated_at = now() where singleton;
  return null;
end;
$$;

create trigger cities_audit after insert or update of status on cinema.cities for each row execute function cinema.audit_publication_transition();
create trigger venues_audit after insert or update of status on cinema.venues for each row execute function cinema.audit_publication_transition();
create trigger auditoriums_audit after insert or update of status on cinema.auditoriums for each row execute function cinema.audit_publication_transition();
create trigger layouts_audit after insert or update of status on cinema.auditorium_layouts for each row execute function cinema.audit_publication_transition();
create trigger sessions_audit after insert or update of status on cinema.sessions for each row execute function cinema.audit_publication_transition();
create trigger sessions_sales_state_audit after update of sales_state on cinema.sessions for each row execute function cinema.audit_session_sales_state();
create trigger ticket_classes_audit after insert or update of status on cinema.ticket_classes for each row execute function cinema.audit_publication_transition();
create trigger pricing_rules_audit after insert or update of status on cinema.pricing_rules for each row execute function cinema.audit_publication_transition();

create trigger cities_validate before insert or update of status on cinema.cities for each row execute function cinema.validate_publication_references();
create trigger venues_validate before insert or update of status on cinema.venues for each row execute function cinema.validate_publication_references();
create trigger auditoriums_validate before insert or update of status on cinema.auditoriums for each row execute function cinema.validate_publication_references();
create trigger layouts_validate before insert or update of status on cinema.auditorium_layouts for each row execute function cinema.validate_publication_references();
create trigger sessions_validate before insert or update of status on cinema.sessions for each row execute function cinema.validate_publication_references();
create trigger pricing_rules_validate before insert or update of status on cinema.pricing_rules for each row execute function cinema.validate_publication_references();

create trigger cities_protect before update or delete on cinema.cities for each row execute function cinema.protect_published_record();
create trigger venues_protect before update or delete on cinema.venues for each row execute function cinema.protect_published_record();
create trigger auditoriums_protect before update or delete on cinema.auditoriums for each row execute function cinema.protect_published_record();
create trigger layouts_protect before update or delete on cinema.auditorium_layouts for each row execute function cinema.protect_published_record();
create trigger sessions_protect before update or delete on cinema.sessions for each row execute function cinema.protect_published_record();
create trigger ticket_classes_protect before update or delete on cinema.ticket_classes for each row execute function cinema.protect_published_record();
create trigger pricing_rules_protect before update or delete on cinema.pricing_rules for each row execute function cinema.protect_published_record();

create trigger venue_facilities_guard before insert or update or delete on cinema.venue_facilities for each row execute function cinema.guard_published_relation_mutation();
create trigger venue_contacts_guard before insert or update or delete on cinema.venue_contacts for each row execute function cinema.guard_published_relation_mutation();
create trigger venue_gallery_guard before insert or update or delete on cinema.venue_gallery for each row execute function cinema.guard_published_relation_mutation();

create trigger audit_no_update_delete before update or delete on cinema.audit_log for each row execute function cinema.reject_audit_mutation();
create trigger audit_no_truncate before truncate on cinema.audit_log for each statement execute function cinema.reject_audit_mutation();
create trigger session_state_audit_no_update_delete before update or delete on cinema.session_state_audit for each row execute function cinema.reject_audit_mutation();
create trigger session_state_audit_no_truncate before truncate on cinema.session_state_audit for each statement execute function cinema.reject_audit_mutation();
create trigger media_audit_no_update_delete before update or delete on cinema.media_rights_audit for each row execute function cinema.reject_audit_mutation();
create trigger media_audit_no_truncate before truncate on cinema.media_rights_audit for each statement execute function cinema.reject_audit_mutation();

create trigger cities_revision after insert or update or delete on cinema.cities for each statement execute function cinema.bump_publication_revision();
create trigger venues_revision after insert or update or delete on cinema.venues for each statement execute function cinema.bump_publication_revision();
create trigger contacts_revision after insert or update or delete on cinema.venue_contacts for each statement execute function cinema.bump_publication_revision();
create trigger facilities_revision after insert or update or delete on cinema.facilities for each statement execute function cinema.bump_publication_revision();
create trigger venue_facilities_revision after insert or update or delete on cinema.venue_facilities for each statement execute function cinema.bump_publication_revision();
create trigger auditoriums_revision after insert or update or delete on cinema.auditoriums for each statement execute function cinema.bump_publication_revision();
create trigger layouts_revision after insert or update or delete on cinema.auditorium_layouts for each statement execute function cinema.bump_publication_revision();
create trigger sessions_revision after insert or update or delete on cinema.sessions for each statement execute function cinema.bump_publication_revision();
create trigger venue_media_revision after insert or update or delete on cinema.venue_media_assets for each statement execute function cinema.bump_publication_revision();
create trigger gallery_revision after insert or update or delete on cinema.venue_gallery for each statement execute function cinema.bump_publication_revision();
create trigger ticket_classes_revision after insert or update or delete on cinema.ticket_classes for each statement execute function cinema.bump_publication_revision();
create trigger pricing_rules_revision after insert or update or delete on cinema.pricing_rules for each statement execute function cinema.bump_publication_revision();

revoke all on all tables in schema cinema from public;
revoke insert, update, delete, truncate, references, trigger on all tables in schema cinema from cineverse_cinema_runtime;
grant select on all tables in schema cinema to cineverse_cinema_runtime;
grant insert on cinema.price_quotes to cineverse_cinema_runtime;
revoke all on all sequences in schema cinema from public, cineverse_cinema_runtime;
revoke all on function cinema.audit_publication_transition() from public;
revoke all on function cinema.audit_media_rights_change() from public;
revoke all on function cinema.audit_session_sales_state() from public;
revoke all on function cinema.protect_published_record() from public;
revoke all on function cinema.validate_publication_references() from public;
revoke all on function cinema.guard_published_relation_mutation() from public;
revoke all on function cinema.reject_audit_mutation() from public;
revoke all on function cinema.bump_publication_revision() from public;
grant usage on schema cinema to anon, authenticated;
grant execute on function cinema.can_read_approved_media(text) to anon, authenticated;

reset role;
create policy cinema_approved_media_select
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'cinema-private' and cinema.can_read_approved_media(name));

commit;
