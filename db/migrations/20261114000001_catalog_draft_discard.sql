begin;

set local role cineverse_catalog_owner;

-- Staff can discard an unpublished movie or editorial draft (F06). Published and
-- archived rows stay immutable and undeletable. A draft is discardable when:
--   * its status is draft or changes_requested (in_review must be returned first),
--   * it was never published (published_at is null), and
--   * it is the newest version of its version group, so a never-published group
--     disappears entirely and a draft revision of a published group is removed
--     while the published/archived versions it was copied from remain.
-- The audit event is appended before deletion; audit tables carry the entity id
-- without a foreign key, so history survives the row.

alter table catalog.audit_log
  drop constraint audit_log_action_check,
  add constraint audit_log_action_check
    check (action in (
      'created', 'updated', 'submitted', 'changes_requested', 'published',
      'archived', 'reopened', 'discarded'
    ));

alter table catalog.staff_idempotency
  drop constraint staff_idempotency_action_check,
  add constraint staff_idempotency_action_check
    check (action in (
      'created', 'updated', 'submitted', 'changes_requested', 'published',
      'archived', 'reopened', 'version_created', 'deleted', 'discarded'
    ));

-- Deletion stays forbidden except for the single row the discard function has
-- bound for this transaction. The runtime role has no DELETE privilege on these
-- tables, so only the owner-defined discard function can reach this branch.
create or replace function catalog.protect_published_record()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  if tg_op = 'DELETE' then
    if tg_table_name in ('movies', 'content_entries')
       and nullif(current_setting('cineverse.catalog_discard_id', true), '') = old.id::text
       and old.status in ('draft', 'changes_requested')
       and old.published_at is null then
      return old;
    end if;
    raise exception 'Catalog records must be archived instead of deleted';
  end if;
  if old.status = 'archived' then
    raise exception 'Archived catalog records are immutable';
  end if;
  if old.status = 'published' then
    if new.status <> 'archived' then
      raise exception 'Published catalog records must be archived before replacement';
    end if;
    if (to_jsonb(old) - 'status' - 'updated_at' - 'search_document') is distinct from
       (to_jsonb(new) - 'status' - 'updated_at' - 'search_document') then
      raise exception 'Archiving a published record cannot change its content';
    end if;
  end if;
  return new;
end;
$$;

-- Returns one of: discarded, not_found, stale, not_draft, not_latest, referenced.
create function catalog.discard_staff_draft(
  p_entity_type text,
  p_entity_id uuid,
  p_expected_updated_at timestamptz
)
returns text
language plpgsql
security definer
set search_path = pg_catalog, catalog
as $$
declare
  actor text;
  request text;
  record_status text;
  record_published_at timestamptz;
  record_updated_at timestamptz;
  record_group uuid;
  record_version integer;
  newer_exists boolean;
begin
  if nullif(current_setting('cineverse.permission', true), '') is distinct from 'catalog.content.edit' then
    raise exception 'Discarding a catalog draft requires catalog.content.edit';
  end if;
  actor := nullif(current_setting('cineverse.actor_id', true), '');
  request := nullif(current_setting('cineverse.request_id', true), '');
  if actor is null or request is null then
    raise exception 'Discarding a catalog draft requires actor and request context';
  end if;

  if p_entity_type = 'movie' then
    select status, published_at, updated_at, version_group_id, version
      into record_status, record_published_at, record_updated_at, record_group, record_version
      from catalog.movies where id = p_entity_id for update;
  elsif p_entity_type = 'content_entry' then
    select status, published_at, updated_at, version_group_id, version
      into record_status, record_published_at, record_updated_at, record_group, record_version
      from catalog.content_entries where id = p_entity_id for update;
  else
    raise exception 'Invalid catalog discard entity';
  end if;

  if record_status is null then return 'not_found'; end if;
  if record_updated_at is distinct from p_expected_updated_at then return 'stale'; end if;
  if record_status not in ('draft', 'changes_requested') or record_published_at is not null then
    return 'not_draft';
  end if;

  -- Same lock key as version creation, so a new version cannot appear concurrently.
  perform pg_advisory_xact_lock(hashtextextended(
    case when p_entity_type = 'movie' then 'catalog.movie.version:' else 'catalog.content.version:' end
      || record_group::text, 0));

  if p_entity_type = 'movie' then
    select exists (select 1 from catalog.movies
                   where version_group_id = record_group and version > record_version)
      into newer_exists;
    if newer_exists then return 'not_latest'; end if;
    if exists (select 1 from catalog.editorial_shelf_movies where movie_id = p_entity_id) then
      return 'referenced';
    end if;
  else
    select exists (select 1 from catalog.content_entries
                   where version_group_id = record_group and version > record_version)
      into newer_exists;
    if newer_exists then return 'not_latest'; end if;
  end if;

  insert into catalog.audit_log
    (entity_type, entity_id, action, from_status, to_status, actor_id, permission_name, reason_code, request_id)
  values (
    p_entity_type, p_entity_id, 'discarded', record_status, 'discarded', actor::uuid,
    'catalog.content.edit',
    nullif(current_setting('cineverse.reason_code', true), ''),
    request::uuid
  );

  -- Remove draft-only relations explicitly while the parent still exists so the
  -- relation guards and their audit triggers (media_artwork_audit,
  -- source_media_audit) record each unlink. Media assets themselves are kept.
  if p_entity_type = 'movie' then
    delete from catalog.movie_genres where movie_id = p_entity_id;
    delete from catalog.movie_credits where movie_id = p_entity_id;
    delete from catalog.movie_artworks where movie_id = p_entity_id;
    delete from catalog.source_media_references where movie_id = p_entity_id;
  else
    delete from catalog.content_artworks where content_id = p_entity_id;
    delete from catalog.source_media_references where content_id = p_entity_id;
  end if;

  perform set_config('cineverse.catalog_discard_id', p_entity_id::text, true);
  if p_entity_type = 'movie' then
    delete from catalog.movies where id = p_entity_id;
  else
    delete from catalog.content_entries where id = p_entity_id;
  end if;
  perform set_config('cineverse.catalog_discard_id', '', true);

  return 'discarded';
end;
$$;

revoke all on function catalog.protect_published_record() from public;
revoke all on function catalog.discard_staff_draft(text, uuid, timestamptz) from public;
grant execute on function catalog.discard_staff_draft(text, uuid, timestamptz)
  to cineverse_catalog_runtime;

reset role;
commit;
