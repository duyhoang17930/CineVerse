begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'catalog-private',
  'catalog-private',
  false,
  15728640,
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
on conflict (id) do nothing;

do $$
begin
  if not exists (
    select 1 from storage.buckets
    where id = 'catalog-private'
      and name = 'catalog-private'
      and public is false
      and file_size_limit = 15728640
      and allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/avif']::text[]
  ) then
    raise exception 'The catalog-private bucket must remain private with approved image limits';
  end if;
end;
$$;

set local role cineverse_catalog_owner;

-- The catalog service publishes only approved content. Draft authoring remains
-- an owner workflow until staff roles and editorial ownership are approved.
alter default privileges in schema catalog
  revoke insert, update, delete, truncate, references, trigger on tables from cineverse_catalog_runtime;
alter default privileges in schema catalog
  grant select on tables to cineverse_catalog_runtime;
alter default privileges in schema catalog
  revoke usage, select, update on sequences from cineverse_catalog_runtime;

create table catalog.movies (
  id uuid primary key default gen_random_uuid(),
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  version integer not null default 1 check (version > 0),
  locale text not null check (locale ~ '^[a-z]{2}(-[A-Z]{2})?$'),
  title text not null check (char_length(title) between 1 and 240),
  synopsis text check (synopsis is null or char_length(synopsis) <= 12000),
  release_date date,
  duration_minutes smallint check (duration_minutes is null or duration_minutes between 1 and 600),
  age_rating text check (age_rating is null or age_rating in ('P', 'K', 'T13', 'T16', 'T18')),
  score numeric(3, 1) check (score is null or score between 0 and 10),
  score_source text check (score_source is null or char_length(score_source) <= 300),
  release_status text not null default 'coming_soon'
    check (release_status in ('now_showing', 'coming_soon', 'ended')),
  source_owner text check (source_owner is null or char_length(source_owner) <= 160),
  source_reference text check (source_reference is null or char_length(source_reference) <= 1000),
  status text not null default 'draft'
    check (status in ('draft', 'in_review', 'changes_requested', 'published', 'archived')),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  search_document tsvector generated always as (
    to_tsvector('simple', coalesce(title, '') || ' ' || coalesce(synopsis, ''))
  ) stored,
  unique (slug, locale, version),
  unique (id, locale),
  check (score is null or score_source is not null),
  check (
    status <> 'published' or
    (published_at is not null and source_owner is not null and source_reference is not null)
  )
);

create index movies_published_locale_slug_idx
  on catalog.movies (locale, slug) where status = 'published';
create index movies_search_document_idx
  on catalog.movies using gin (search_document) where status = 'published';
create index movies_published_filters_idx
  on catalog.movies (locale, release_status, age_rating, slug) where status = 'published';

create table catalog.genres (
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  locale text not null check (locale ~ '^[a-z]{2}(-[A-Z]{2})?$'),
  name text not null check (char_length(name) between 1 and 80),
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  primary key (slug, locale)
);

create table catalog.movie_genres (
  movie_id uuid not null,
  locale text not null,
  genre_slug text not null,
  primary key (movie_id, genre_slug),
  foreign key (movie_id, locale) references catalog.movies (id, locale) on delete cascade,
  foreign key (genre_slug, locale) references catalog.genres (slug, locale) on delete restrict
);
create index movie_genres_genre_idx on catalog.movie_genres (genre_slug, movie_id);

create table catalog.movie_credits (
  id uuid primary key default gen_random_uuid(),
  movie_id uuid not null references catalog.movies (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 160),
  role text not null check (role in ('cast', 'director', 'writer', 'producer', 'composer')),
  character_name text check (character_name is null or char_length(character_name) <= 160),
  position smallint not null default 0 check (position >= 0),
  unique (movie_id, role, position)
);
create index movie_credits_movie_role_idx on catalog.movie_credits (movie_id, role, position);

create table catalog.media_assets (
  id uuid primary key default gen_random_uuid(),
  bucket_id text not null check (bucket_id = 'catalog-private'),
  object_path text not null check (object_path <> '' and object_path !~ '(^/|(^|/)\.\.?(/|$))'),
  alt_text text not null check (char_length(alt_text) between 1 and 300),
  media_type text not null check (media_type in ('image/jpeg', 'image/png', 'image/webp', 'image/avif')),
  rights_status text not null default 'unverified'
    check (rights_status in ('unverified', 'approved', 'rejected', 'expired')),
  rights_owner text check (rights_owner is null or char_length(rights_owner) <= 200),
  license_reference text check (license_reference is null or char_length(license_reference) <= 500),
  rights_start timestamptz,
  rights_end timestamptz,
  created_at timestamptz not null default now(),
  unique (bucket_id, object_path),
  check (rights_end is null or rights_start is null or rights_end > rights_start),
  check (
    rights_status <> 'approved' or
    (rights_owner is not null and license_reference is not null)
  )
);

create function catalog.can_read_approved_media(requested_path text)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, catalog
as $$
  select exists (
    select 1
    from catalog.media_assets asset
    where asset.bucket_id = 'catalog-private'
      and asset.object_path = requested_path
      and asset.rights_status = 'approved'
      and (asset.rights_start is null or asset.rights_start <= now())
      and (asset.rights_end is null or asset.rights_end > now())
  );
$$;

create table catalog.movie_artworks (
  movie_id uuid not null references catalog.movies (id) on delete cascade,
  asset_id uuid not null references catalog.media_assets (id) on delete restrict,
  variant text not null check (variant in ('poster', 'landscape', 'hero')),
  position smallint not null default 0 check (position >= 0),
  primary key (movie_id, variant, position)
);
create index movie_artworks_asset_idx on catalog.movie_artworks (asset_id);

create table catalog.content_entries (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('article', 'policy', 'faq', 'service')),
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  locale text not null check (locale ~ '^[a-z]{2}(-[A-Z]{2})?$'),
  version integer not null default 1 check (version > 0),
  title text not null check (char_length(title) between 1 and 240),
  summary text check (summary is null or char_length(summary) <= 2000),
  body_markdown text not null check (char_length(body_markdown) <= 100000),
  category text check (category is null or char_length(category) <= 120),
  source_owner text check (source_owner is null or char_length(source_owner) <= 160),
  source_reference text check (source_reference is null or char_length(source_reference) <= 1000),
  status text not null default 'draft'
    check (status in ('draft', 'in_review', 'changes_requested', 'published', 'archived')),
  effective_at timestamptz,
  published_at timestamptz,
  valid_until timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (kind, slug, locale, version),
  check (kind = 'policy' or effective_at is null),
  check (valid_until is null or effective_at is null or valid_until > effective_at),
  check (
    status <> 'published' or
    (published_at is not null and source_owner is not null and source_reference is not null)
  )
);
create index content_entries_published_list_idx
  on catalog.content_entries (kind, locale, slug, version desc)
  where status = 'published';

create table catalog.editorial_shelves (
  id uuid primary key default gen_random_uuid(),
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  locale text not null check (locale ~ '^[a-z]{2}(-[A-Z]{2})?$'),
  version integer not null default 1 check (version > 0),
  title text not null check (char_length(title) between 1 and 120),
  source_owner text check (source_owner is null or char_length(source_owner) <= 160),
  source_reference text check (source_reference is null or char_length(source_reference) <= 1000),
  published_at timestamptz,
  status text not null default 'draft'
    check (status in ('draft', 'in_review', 'changes_requested', 'published', 'archived')),
  updated_at timestamptz not null default now(),
  unique (slug, locale, version),
  check (
    status <> 'published' or
    (published_at is not null and source_owner is not null and source_reference is not null)
  )
);

create table catalog.editorial_shelf_movies (
  shelf_id uuid not null references catalog.editorial_shelves (id) on delete restrict,
  movie_id uuid not null,
  position integer not null check (position >= 0),
  primary key (shelf_id, position),
  unique (shelf_id, movie_id),
  foreign key (movie_id) references catalog.movies (id) on delete restrict
);

create table catalog.audit_log (
  id bigint generated always as identity primary key,
  entity_type text not null check (entity_type in ('movie', 'content_entry', 'editorial_shelf')),
  entity_id uuid not null,
  action text not null check (action in ('created', 'submitted', 'changes_requested', 'published', 'archived', 'reopened')),
  from_status text,
  to_status text not null,
  actor_id uuid,
  occurred_at timestamptz not null default now()
);
create index catalog_audit_entity_idx on catalog.audit_log (entity_type, entity_id, occurred_at desc);

create table catalog.media_rights_audit (
  id bigint generated always as identity primary key,
  asset_id uuid not null,
  action text not null check (action in ('registered', 'updated')),
  from_status text,
  to_status text not null,
  actor_id uuid,
  occurred_at timestamptz not null default now()
);
create index media_rights_audit_asset_idx
  on catalog.media_rights_audit (asset_id, occurred_at desc);

create table catalog.publication_revision (
  singleton boolean primary key default true check (singleton),
  revision bigint not null default 1,
  updated_at timestamptz not null default now()
);
insert into catalog.publication_revision (singleton) values (true);

create function catalog.audit_publication_transition()
returns trigger
language plpgsql
set search_path = pg_catalog, catalog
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
    if next_status <> 'draft' then
      raise exception 'New catalog records must start in draft';
    end if;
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
      raise exception 'Invalid catalog publication transition: % to %', previous_status, next_status;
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
  insert into catalog.audit_log (entity_type, entity_id, action, from_status, to_status, actor_id)
  values (
    case tg_table_name
      when 'movies' then 'movie'
      when 'content_entries' then 'content_entry'
      else 'editorial_shelf'
    end,
    new.id,
    change_action,
    previous_status,
    next_status,
    case when actor is null then null else actor::uuid end
  );

  return new;
end;
$$;

create function catalog.protect_published_record()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Catalog records must be archived instead of deleted';
  end if;
  if old.status = 'archived' then
    raise exception 'Archived catalog records are immutable';
  end if;
  if old.status = 'published' then
    if new.status <> 'archived' then
      raise exception 'Published catalog records must be archived before replacement';
    end if;
    if (to_jsonb(old) - 'status' - 'updated_at') is distinct from
       (to_jsonb(new) - 'status' - 'updated_at') then
      raise exception 'Archiving a published record cannot change its content';
    end if;
  end if;
  return new;
end;
$$;

create trigger movies_protect_published
  before update or delete on catalog.movies
  for each row execute function catalog.protect_published_record();
create trigger content_protect_published
  before update or delete on catalog.content_entries
  for each row execute function catalog.protect_published_record();
create trigger shelves_protect_published
  before update or delete on catalog.editorial_shelves
  for each row execute function catalog.protect_published_record();

create function catalog.guard_published_relation_mutation()
returns trigger
language plpgsql
set search_path = pg_catalog, catalog
as $$
declare
  parent_id uuid;
  parent_status text;
begin
  if tg_op in ('UPDATE', 'DELETE') then
    if tg_table_name = 'editorial_shelf_movies' then
      parent_id := old.shelf_id;
      select status into parent_status
      from catalog.editorial_shelves where id = parent_id;
    else
      parent_id := old.movie_id;
      select status into parent_status
      from catalog.movies where id = parent_id;
    end if;
    if parent_status in ('published', 'archived') then
      raise exception 'Relations of published catalog records are immutable';
    end if;
  end if;

  if tg_op <> 'DELETE' then
    if tg_table_name = 'editorial_shelf_movies' then
      parent_id := new.shelf_id;
      select status into parent_status
      from catalog.editorial_shelves where id = parent_id;
    else
      parent_id := new.movie_id;
      select status into parent_status
      from catalog.movies where id = parent_id;
    end if;
    if parent_status in ('published', 'archived') then
      raise exception 'Relations of published catalog records are immutable';
    end if;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

create trigger movie_genres_guard
  before insert or update or delete on catalog.movie_genres
  for each row execute function catalog.guard_published_relation_mutation();
create trigger movie_credits_guard
  before insert or update or delete on catalog.movie_credits
  for each row execute function catalog.guard_published_relation_mutation();
create trigger movie_artworks_guard
  before insert or update or delete on catalog.movie_artworks
  for each row execute function catalog.guard_published_relation_mutation();
create trigger shelf_movies_guard
  before insert or update or delete on catalog.editorial_shelf_movies
  for each row execute function catalog.guard_published_relation_mutation();

create trigger movies_audit_transition
  after insert or update of status on catalog.movies
  for each row execute function catalog.audit_publication_transition();
create trigger content_entries_audit_transition
  after insert or update of status on catalog.content_entries
  for each row execute function catalog.audit_publication_transition();
create trigger editorial_shelves_audit_transition
  after insert or update of status on catalog.editorial_shelves
  for each row execute function catalog.audit_publication_transition();

create function catalog.audit_media_rights_change()
returns trigger
language plpgsql
set search_path = pg_catalog, catalog
as $$
declare
  actor text;
begin
  if tg_op = 'DELETE' then
    raise exception 'Catalog media rights records must be retained';
  end if;

  actor := nullif(current_setting('cineverse.actor_id', true), '');
  insert into catalog.media_rights_audit (asset_id, action, from_status, to_status, actor_id)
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

create trigger media_rights_audit
  after insert or update
  on catalog.media_assets
  for each row execute function catalog.audit_media_rights_change();
create trigger media_assets_retain_rights_history
  before delete on catalog.media_assets
  for each row execute function catalog.audit_media_rights_change();

create function catalog.reject_audit_mutation()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  raise exception 'Catalog audit records are append-only';
end;
$$;

create trigger catalog_audit_no_update_delete
  before update or delete on catalog.audit_log
  for each row execute function catalog.reject_audit_mutation();
create trigger catalog_audit_no_truncate
  before truncate on catalog.audit_log
  for each statement execute function catalog.reject_audit_mutation();
create trigger media_audit_no_update_delete
  before update or delete on catalog.media_rights_audit
  for each row execute function catalog.reject_audit_mutation();
create trigger media_audit_no_truncate
  before truncate on catalog.media_rights_audit
  for each statement execute function catalog.reject_audit_mutation();

create function catalog.bump_publication_revision()
returns trigger
language plpgsql
set search_path = pg_catalog, catalog
as $$
begin
  update catalog.publication_revision
  set revision = revision + 1, updated_at = now()
  where singleton;
  return null;
end;
$$;

create trigger movies_revision after insert or update or delete on catalog.movies
  for each statement execute function catalog.bump_publication_revision();
create trigger content_revision after insert or update or delete on catalog.content_entries
  for each statement execute function catalog.bump_publication_revision();
create trigger genre_revision after insert or update or delete on catalog.genres
  for each statement execute function catalog.bump_publication_revision();
create trigger movie_genres_revision after insert or update or delete on catalog.movie_genres
  for each statement execute function catalog.bump_publication_revision();
create trigger credits_revision after insert or update or delete on catalog.movie_credits
  for each statement execute function catalog.bump_publication_revision();
create trigger assets_revision after insert or update or delete on catalog.media_assets
  for each statement execute function catalog.bump_publication_revision();
create trigger artwork_revision after insert or update or delete on catalog.movie_artworks
  for each statement execute function catalog.bump_publication_revision();
create trigger shelves_revision after insert or update or delete on catalog.editorial_shelves
  for each statement execute function catalog.bump_publication_revision();
create trigger shelf_movies_revision after insert or update or delete on catalog.editorial_shelf_movies
  for each statement execute function catalog.bump_publication_revision();

-- Catalog's API process can read only. Authoring is performed by the separately
-- controlled owner workflow; no browser role can access this schema.
revoke all on all tables in schema catalog from public;
revoke insert, update, delete, truncate, references, trigger on all tables in schema catalog
  from cineverse_catalog_runtime;
grant select on all tables in schema catalog to cineverse_catalog_runtime;
revoke all on all sequences in schema catalog from public, cineverse_catalog_runtime;
revoke all on function catalog.audit_publication_transition() from public;
revoke all on function catalog.audit_media_rights_change() from public;
revoke all on function catalog.protect_published_record() from public;
revoke all on function catalog.guard_published_relation_mutation() from public;
revoke all on function catalog.reject_audit_mutation() from public;
revoke all on function catalog.bump_publication_revision() from public;
grant usage on schema catalog to anon, authenticated;
grant execute on function catalog.can_read_approved_media(text) to anon, authenticated;

-- Private assets can be signed only while a matching approved rights record is current.
reset role;
create policy catalog_approved_media_select
  on storage.objects
  for select
  to anon, authenticated
  using (
    bucket_id = 'catalog-private'
    and catalog.can_read_approved_media(name)
  );

commit;
