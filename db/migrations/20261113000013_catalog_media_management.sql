begin;

set local role cineverse_catalog_owner;

-- Staff-managed source media: posters, landscape banners, covers, trailers, and still galleries.
-- Imported Galaxy Cinema rows keep their galaxycine.vn source page; staff-added rows may omit it.

alter table catalog.source_media_references
  alter column source_page_url drop not null,
  drop constraint source_media_references_source_page_url_check,
  add constraint source_media_references_source_page_url_check
    check (source_page_url is null or (source_page_url ~ '^https://' and char_length(source_page_url) <= 2048)),
  add constraint source_media_references_source_url_length
    check (char_length(source_url) <= 2048),
  add constraint source_media_references_cloudinary_url_length
    check (cloudinary_url is null or char_length(cloudinary_url) <= 2048),
  drop constraint source_media_references_media_kind_check,
  add constraint source_media_references_media_kind_check
    check (media_kind in ('poster', 'landscape', 'trailer', 'cover', 'still')),
  add column position smallint not null default 0
    check (position between 0 and 99),
  add column updated_at timestamptz not null default clock_timestamp(),
  add constraint source_media_single_slot_position
    check (media_kind = 'still' or position = 0),
  add constraint source_media_still_is_image
    check (media_kind <> 'still' or source_url !~ '^https://(www\.|m\.)?(youtube\.com|youtu\.be)/'),
  drop constraint source_media_owner_kind_unique,
  add constraint source_media_owner_kind_position_unique
    unique nulls not distinct (movie_id, content_id, media_kind, position)
    deferrable initially immediate;

comment on column catalog.source_media_references.position is
  'Gallery order for still images; always 0 for poster, landscape, trailer, and cover.';
comment on column catalog.source_media_references.updated_at is
  'Optimistic concurrency token for staff media edits.';

create table catalog.source_media_audit (
  id bigint generated always as identity primary key,
  media_id uuid not null,
  entity_type text not null check (entity_type in ('movie', 'content_entry')),
  entity_id uuid not null,
  media_kind text not null check (media_kind in ('poster', 'landscape', 'trailer', 'cover', 'still')),
  action text not null check (action in ('created', 'updated', 'deleted')),
  before_state jsonb,
  after_state jsonb,
  actor_id uuid,
  permission_name text check (permission_name is null or permission_name ~ '^[a-z]+(\.[a-z_]+)+$'),
  reason_code text check (reason_code is null or reason_code ~ '^[A-Za-z0-9._:-]{1,80}$'),
  request_id uuid,
  occurred_at timestamptz not null default clock_timestamp()
);
create index source_media_audit_entity_idx
  on catalog.source_media_audit (entity_type, entity_id, occurred_at desc, id desc);

create function catalog.audit_source_media_change()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, catalog
as $$
declare
  ref catalog.source_media_references;
  actor text;
  action_name text;
  before_json jsonb;
  after_json jsonb;
begin
  if tg_op = 'DELETE' then
    ref := old;
    action_name := 'deleted';
    before_json := to_jsonb(old) - 'updated_at';
  elsif tg_op = 'INSERT' then
    ref := new;
    action_name := 'created';
    after_json := to_jsonb(new) - 'updated_at';
  else
    ref := new;
    before_json := to_jsonb(old) - 'updated_at';
    after_json := to_jsonb(new) - 'updated_at';
    if before_json is not distinct from after_json then
      return null;
    end if;
    action_name := 'updated';
  end if;

  actor := nullif(current_setting('cineverse.actor_id', true), '');
  insert into catalog.source_media_audit
    (media_id, entity_type, entity_id, media_kind, action, before_state, after_state,
     actor_id, permission_name, reason_code, request_id)
  values (
    ref.id,
    case when ref.movie_id is not null then 'movie' else 'content_entry' end,
    coalesce(ref.movie_id, ref.content_id),
    ref.media_kind,
    action_name,
    before_json,
    after_json,
    case when actor is null then null else actor::uuid end,
    nullif(current_setting('cineverse.permission', true), ''),
    nullif(current_setting('cineverse.reason_code', true), ''),
    nullif(current_setting('cineverse.request_id', true), '')::uuid
  );
  return null;
end;
$$;

create function catalog.touch_source_media_updated_at()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end;
$$;

create trigger source_media_touch_updated_at
  before update on catalog.source_media_references
  for each row execute function catalog.touch_source_media_updated_at();
create trigger source_media_audit_change
  after insert or update or delete on catalog.source_media_references
  for each row execute function catalog.audit_source_media_change();
create trigger source_media_audit_no_update_delete
  before update or delete on catalog.source_media_audit
  for each row execute function catalog.reject_audit_mutation();
create trigger source_media_audit_no_truncate
  before truncate on catalog.source_media_audit
  for each statement execute function catalog.reject_audit_mutation();

alter table catalog.staff_idempotency
  drop constraint staff_idempotency_entity_type_check,
  add constraint staff_idempotency_entity_type_check
    check (entity_type in ('movie', 'content_entry', 'media_asset', 'source_media')),
  drop constraint staff_idempotency_action_check,
  add constraint staff_idempotency_action_check
    check (action in (
      'created', 'updated', 'submitted', 'changes_requested', 'published',
      'archived', 'reopened', 'version_created', 'deleted'
    ));

revoke all on catalog.source_media_audit from public;
revoke all on function catalog.audit_source_media_change() from public;
revoke all on function catalog.touch_source_media_updated_at() from public;

grant insert (
  movie_id, content_id, media_kind, position, source_url, source_page_url, source_owner,
  rights_status, cloudinary_url
) on catalog.source_media_references to cineverse_catalog_runtime;
grant update (
  position, source_url, source_page_url, source_owner, rights_status, cloudinary_url
) on catalog.source_media_references to cineverse_catalog_runtime;
grant delete on catalog.source_media_references to cineverse_catalog_runtime;
grant select on catalog.source_media_audit to cineverse_catalog_runtime;

reset role;
commit;
