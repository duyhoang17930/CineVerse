begin;

set local role cineverse_catalog_owner;

alter table catalog.movies add column version_group_id uuid;
with groups as (
  select slug, locale, gen_random_uuid() as version_group_id
  from catalog.movies group by slug, locale
)
update catalog.movies movie
set version_group_id = groups.version_group_id
from groups
where movie.slug = groups.slug and movie.locale = groups.locale;
alter table catalog.movies
  alter column version_group_id set default gen_random_uuid(),
  alter column version_group_id set not null;
create unique index movies_version_group_version_idx
  on catalog.movies (version_group_id, version);

alter table catalog.content_entries add column version_group_id uuid;
with groups as (
  select kind, slug, locale, gen_random_uuid() as version_group_id
  from catalog.content_entries group by kind, slug, locale
)
update catalog.content_entries entry
set version_group_id = groups.version_group_id
from groups
where entry.kind = groups.kind and entry.slug = groups.slug and entry.locale = groups.locale;
alter table catalog.content_entries
  alter column version_group_id set default gen_random_uuid(),
  alter column version_group_id set not null;
create unique index content_version_group_version_idx
  on catalog.content_entries (version_group_id, version);

alter table catalog.audit_log
  drop constraint audit_log_action_check;
alter table catalog.audit_log
  add constraint audit_log_action_check
  check (action in ('created', 'updated', 'submitted', 'changes_requested', 'published', 'archived', 'reopened'));
alter table catalog.audit_log
  add column permission_name text check (permission_name is null or permission_name ~ '^[a-z]+(\.[a-z_]+)+$'),
  add column reason_code text check (reason_code is null or reason_code ~ '^[A-Za-z0-9._:-]{1,80}$'),
  add column request_id uuid;

create table catalog.staff_idempotency (
  staff_id uuid not null,
  key_hash text not null check (key_hash ~ '^[a-f0-9]{64}$'),
  request_fingerprint text not null check (request_fingerprint ~ '^[a-f0-9]{64}$'),
  entity_type text not null check (entity_type in ('movie', 'content_entry')),
  entity_id uuid not null,
  action text not null check (action in (
    'created', 'updated', 'submitted', 'changes_requested', 'published',
    'archived', 'reopened', 'version_created'
  )),
  created_at timestamptz not null default clock_timestamp(),
  primary key (staff_id, key_hash)
);
create index catalog_staff_idempotency_created_idx
  on catalog.staff_idempotency (created_at);

create or replace function catalog.audit_publication_transition()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, catalog
as $$
declare
  previous_status text;
  next_status text;
  actor text;
  command_permission text;
  required_permission text;
  change_action text;
begin
  command_permission := nullif(current_setting('cineverse.permission', true), '');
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
    required_permission := case next_status
      when 'in_review' then 'catalog.content.review'
      when 'changes_requested' then 'catalog.content.review'
      when 'published' then 'catalog.content.publish'
      when 'archived' then 'catalog.content.archive'
      else 'catalog.content.edit'
    end;
    if command_permission is distinct from required_permission then
      raise exception 'Catalog transition requires permission %', required_permission;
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
  insert into catalog.audit_log
    (entity_type, entity_id, action, from_status, to_status, actor_id, permission_name, reason_code, request_id)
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
    case when actor is null then null else actor::uuid end,
    command_permission,
    nullif(current_setting('cineverse.reason_code', true), ''),
    nullif(current_setting('cineverse.request_id', true), '')::uuid
  );

  return new;
end;
$$;

create function catalog.audit_draft_edit()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, catalog
as $$
declare
  actor text;
begin
  if old.status is distinct from new.status or (
     nullif(current_setting('cineverse.audit_relations_changed', true), '') is distinct from 'true' and
     (to_jsonb(old) - 'updated_at') is not distinct from (to_jsonb(new) - 'updated_at')
  ) then
    return null;
  end if;

  actor := nullif(current_setting('cineverse.actor_id', true), '');
  insert into catalog.audit_log
    (entity_type, entity_id, action, from_status, to_status, actor_id, permission_name, reason_code, request_id)
  values (
    case tg_table_name when 'movies' then 'movie' else 'content_entry' end,
    new.id,
    'updated',
    old.status,
    new.status,
    case when actor is null then null else actor::uuid end,
    nullif(current_setting('cineverse.permission', true), ''),
    nullif(current_setting('cineverse.reason_code', true), ''),
    nullif(current_setting('cineverse.request_id', true), '')::uuid
  );
  return null;
end;
$$;

create trigger movies_audit_draft_edit
  after update on catalog.movies
  for each row execute function catalog.audit_draft_edit();
create trigger content_entries_audit_draft_edit
  after update on catalog.content_entries
  for each row execute function catalog.audit_draft_edit();

create or replace function catalog.bump_publication_revision()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, catalog
as $$
begin
  update catalog.publication_revision
  set revision = revision + 1, updated_at = now()
  where singleton;
  return null;
end;
$$;

create function catalog.apply_staff_transition(
  p_entity_type text,
  p_entity_id uuid,
  p_target_status text,
  p_expected_updated_at timestamptz
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, catalog
as $$
declare
  changed_rows integer;
begin
  if p_target_status not in ('draft', 'in_review', 'changes_requested', 'published', 'archived') then
    raise exception 'Invalid catalog workflow status';
  end if;

  if p_entity_type = 'movie' then
    update catalog.movies
       set status = p_target_status,
           published_at = case when p_target_status = 'published'
             then coalesce(published_at, clock_timestamp()) else published_at end,
           updated_at = clock_timestamp()
     where id = p_entity_id and updated_at = p_expected_updated_at;
  elsif p_entity_type = 'content_entry' then
    update catalog.content_entries
       set status = p_target_status,
           published_at = case when p_target_status = 'published'
             then coalesce(published_at, clock_timestamp()) else published_at end,
           updated_at = clock_timestamp()
     where id = p_entity_id and updated_at = p_expected_updated_at;
  else
    raise exception 'Invalid catalog workflow entity';
  end if;
  get diagnostics changed_rows = row_count;
  return changed_rows = 1;
end;
$$;

revoke all on catalog.staff_idempotency, catalog.audit_log from public;
revoke insert, update, delete, truncate, references, trigger
  on catalog.staff_idempotency, catalog.audit_log from cineverse_catalog_runtime;
revoke all on function catalog.audit_publication_transition() from public;
revoke all on function catalog.audit_draft_edit() from public;
revoke all on function catalog.bump_publication_revision() from public;
revoke all on function catalog.apply_staff_transition(text, uuid, text, timestamptz) from public;

grant insert (
  slug, version_group_id, version, locale, title, synopsis, release_date, duration_minutes, age_rating, score,
  score_source, release_status, source_owner, source_reference
) on catalog.movies to cineverse_catalog_runtime;
grant update (
  slug, locale, title, synopsis, release_date, duration_minutes, age_rating, score,
  score_source, release_status, source_owner, source_reference, updated_at
) on catalog.movies to cineverse_catalog_runtime;
grant insert, delete on catalog.movie_genres, catalog.movie_credits, catalog.movie_artworks
  to cineverse_catalog_runtime;
grant insert (
  kind, slug, version_group_id, locale, version, title, summary, body_markdown, category, source_owner,
  source_reference, effective_at, valid_until
) on catalog.content_entries to cineverse_catalog_runtime;
grant update (
  kind, slug, locale, title, summary, body_markdown, category, source_owner,
  source_reference, effective_at, valid_until, updated_at
) on catalog.content_entries to cineverse_catalog_runtime;
grant select, insert on catalog.staff_idempotency to cineverse_catalog_runtime;
grant execute on function catalog.apply_staff_transition(text, uuid, text, timestamptz)
  to cineverse_catalog_runtime;

reset role;
commit;
