begin;

set local role cineverse_catalog_owner;

alter table catalog.media_assets
  add column updated_at timestamptz not null default now(),
  add column width integer check (width is null or width between 1 and 20000),
  add column height integer check (height is null or height between 1 and 20000),
  add constraint media_assets_dimensions_pair check (
    (width is null and height is null) or
    (width is not null and height is not null and width::bigint * height::bigint <= 100000000)
  );
alter table catalog.media_rights_audit
  add column permission_name text check (permission_name is null or permission_name ~ '^[a-z]+(\.[a-z_]+)+$'),
  add column reason_code text check (reason_code is null or reason_code ~ '^[A-Za-z0-9._:-]{1,80}$'),
  add column request_id uuid;

create table catalog.staff_media_upload_grants (
  id uuid primary key,
  staff_id uuid not null,
  entity_type text not null check (entity_type in ('movie', 'content_entry')),
  entity_id uuid not null,
  object_path text not null unique check (object_path ~ '^drafts/(movie|content_entry)/[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp|avif)$'),
  media_type text not null check (media_type in ('image/jpeg', 'image/png', 'image/webp', 'image/avif')),
  variant text not null check (variant in ('poster', 'landscape', 'hero', 'cover', 'inline')),
  alt_text text not null check (char_length(alt_text) between 1 and 300),
  rights_owner text not null check (char_length(rights_owner) between 1 and 200),
  license_reference text not null check (char_length(license_reference) between 1 and 500),
  rights_start timestamptz,
  rights_end timestamptz,
  expected_updated_at timestamptz not null,
  idempotency_key_hash text not null check (idempotency_key_hash ~ '^[a-f0-9]{64}$'),
  request_fingerprint text not null check (request_fingerprint ~ '^[a-f0-9]{64}$'),
  request_id uuid not null,
  expires_at timestamptz not null,
  preview_until timestamptz,
  consumed_at timestamptz,
  created_at timestamptz not null default clock_timestamp(),
  unique (staff_id, idempotency_key_hash),
  check (rights_end is null or rights_start is null or rights_end > rights_start)
);
create index staff_media_upload_grants_expiry_idx
  on catalog.staff_media_upload_grants (expires_at) where consumed_at is null;

create table catalog.content_artworks (
  content_id uuid not null references catalog.content_entries (id) on delete cascade,
  asset_id uuid not null references catalog.media_assets (id) on delete restrict,
  variant text not null check (variant in ('cover', 'inline')),
  position smallint not null default 0 check (position >= 0),
  primary key (content_id, variant, position)
);
create index content_artworks_asset_idx on catalog.content_artworks (asset_id);

create function catalog.require_current_catalog_media_rights()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, catalog
as $$
declare
  has_invalid_media boolean;
begin
  if new.status <> 'published' or old.status = 'published' then return new; end if;
  if tg_table_name = 'movies' then
    select exists (
      select 1 from catalog.movie_artworks relation
      join catalog.media_assets asset on asset.id = relation.asset_id
      where relation.movie_id = new.id
        and (asset.rights_status <> 'approved'
          or (asset.rights_start is not null and asset.rights_start > now())
          or (asset.rights_end is not null and asset.rights_end <= now()))
    ) into has_invalid_media;
  else
    select exists (
      select 1 from catalog.content_artworks relation
      join catalog.media_assets asset on asset.id = relation.asset_id
      where relation.content_id = new.id
        and (asset.rights_status <> 'approved'
          or (asset.rights_start is not null and asset.rights_start > now())
          or (asset.rights_end is not null and asset.rights_end <= now()))
    ) into has_invalid_media;
  end if;
  if has_invalid_media then
    raise exception 'All linked Catalog artwork must have current approved rights before publication';
  end if;
  return new;
end;
$$;
create trigger movies_media_rights_before_publish
  before update of status on catalog.movies
  for each row execute function catalog.require_current_catalog_media_rights();
create trigger content_media_rights_before_publish
  before update of status on catalog.content_entries
  for each row execute function catalog.require_current_catalog_media_rights();

create table catalog.media_artwork_audit (
  id bigint generated always as identity primary key,
  entity_type text not null check (entity_type in ('movie', 'content_entry')),
  entity_id uuid not null,
  asset_id uuid not null,
  variant text not null check (variant in ('poster', 'landscape', 'hero', 'cover', 'inline')),
  action text not null check (action in ('linked', 'unlinked')),
  actor_id uuid,
  permission_name text check (permission_name is null or permission_name ~ '^[a-z]+(\.[a-z_]+)+$'),
  reason_code text check (reason_code is null or reason_code ~ '^[A-Za-z0-9._:-]{1,80}$'),
  request_id uuid,
  occurred_at timestamptz not null default clock_timestamp()
);
create index media_artwork_audit_entity_idx
  on catalog.media_artwork_audit (entity_type, entity_id, occurred_at desc);

create function catalog.audit_media_artwork_change()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, catalog
as $$
declare
  entity_kind text;
  parent_id uuid;
  linked_asset_id uuid;
  artwork_variant text;
  action_name text;
  actor text;
begin
  entity_kind := case tg_table_name when 'movie_artworks' then 'movie' else 'content_entry' end;
  if tg_op = 'DELETE' then
    if tg_table_name = 'movie_artworks' then parent_id := old.movie_id;
    else parent_id := old.content_id; end if;
    linked_asset_id := old.asset_id;
    artwork_variant := old.variant;
    action_name := 'unlinked';
  else
    if tg_table_name = 'movie_artworks' then parent_id := new.movie_id;
    else parent_id := new.content_id; end if;
    linked_asset_id := new.asset_id;
    artwork_variant := new.variant;
    action_name := 'linked';
  end if;
  actor := nullif(current_setting('cineverse.actor_id', true), '');
  insert into catalog.media_artwork_audit
    (entity_type, entity_id, asset_id, variant, action, actor_id,
     permission_name, reason_code, request_id)
  values (
    entity_kind, parent_id, linked_asset_id, artwork_variant, action_name,
    case when actor is null then null else actor::uuid end,
    nullif(current_setting('cineverse.permission', true), ''),
    nullif(current_setting('cineverse.reason_code', true), ''),
    nullif(current_setting('cineverse.request_id', true), '')::uuid
  );
  return null;
end;
$$;
create trigger movie_artwork_audit
  after insert or delete on catalog.movie_artworks
  for each row execute function catalog.audit_media_artwork_change();
create trigger content_artwork_audit
  after insert or delete on catalog.content_artworks
  for each row execute function catalog.audit_media_artwork_change();
create trigger media_artwork_audit_no_update_delete
  before update or delete on catalog.media_artwork_audit
  for each row execute function catalog.reject_audit_mutation();
create trigger media_artwork_audit_no_truncate
  before truncate on catalog.media_artwork_audit
  for each statement execute function catalog.reject_audit_mutation();

alter table catalog.staff_idempotency
  drop constraint staff_idempotency_entity_type_check;
alter table catalog.staff_idempotency
  add constraint staff_idempotency_entity_type_check
  check (entity_type in ('movie', 'content_entry', 'media_asset'));

create function catalog.guard_content_artwork_mutation()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, catalog
as $$
declare
  content_id uuid;
  content_status text;
begin
  content_id := case when tg_op = 'DELETE' then old.content_id else new.content_id end;
  select status into content_status from catalog.content_entries where id = content_id;
  if content_status is null then
    raise exception 'Editorial content record does not exist';
  end if;
  if content_status in ('published', 'archived') then
    raise exception 'Relations of published editorial records are immutable';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;
create trigger content_artworks_guard
  before insert or update or delete on catalog.content_artworks
  for each row execute function catalog.guard_content_artwork_mutation();

create or replace function catalog.audit_media_rights_change()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, catalog
as $$
declare
  actor text;
begin
  if tg_op = 'DELETE' then
    raise exception 'Catalog media rights records must be retained';
  end if;

  actor := nullif(current_setting('cineverse.actor_id', true), '');
  insert into catalog.media_rights_audit
    (asset_id, action, from_status, to_status, actor_id, permission_name, reason_code, request_id)
  values (
    new.id,
    case when tg_op = 'INSERT' then 'registered' else 'updated' end,
    case when tg_op = 'INSERT' then null else old.rights_status end,
    new.rights_status,
    case when actor is null then null else actor::uuid end,
    nullif(current_setting('cineverse.permission', true), ''),
    nullif(current_setting('cineverse.reason_code', true), ''),
    nullif(current_setting('cineverse.request_id', true), '')::uuid
  );
  return new;
end;
$$;

create function catalog.can_upload_staff_media(requested_path text)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, catalog
as $$
  select exists (
    select 1 from catalog.staff_media_upload_grants grant_row
    where grant_row.object_path = requested_path
      and grant_row.consumed_at is null
      and grant_row.expires_at > now()
  );
$$;

create function catalog.can_read_staff_media_preview(requested_path text)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, catalog
as $$
  select exists (
    select 1
    from catalog.staff_media_upload_grants grant_row
    join catalog.media_assets asset
      on asset.bucket_id = 'catalog-private' and asset.object_path = grant_row.object_path
    where grant_row.object_path = requested_path
      and grant_row.consumed_at is not null
      and grant_row.preview_until > now()
      and asset.rights_status in ('unverified', 'rejected', 'expired')
  );
$$;

create function catalog.apply_staff_media_rights(
  p_asset_id uuid,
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
  if nullif(current_setting('cineverse.permission', true), '') is distinct from 'catalog.media.rights' then
    raise exception 'Media rights action requires catalog.media.rights';
  end if;
  if p_target_status not in ('approved', 'rejected', 'expired') then
    raise exception 'Invalid media rights transition';
  end if;

  update catalog.media_assets
     set rights_status = p_target_status,
         updated_at = clock_timestamp()
   where id = p_asset_id
     and (
       (p_target_status in ('approved', 'rejected') and rights_status = 'unverified')
       or (p_target_status = 'expired' and rights_status <> 'expired'
         and rights_end is not null and rights_end <= now())
     )
     and rights_owner is not null
     and license_reference is not null
     and updated_at = p_expected_updated_at;
  get diagnostics changed_rows = row_count;
  return changed_rows = 1;
end;
$$;

create trigger content_artworks_revision
  after insert or update or delete on catalog.content_artworks
  for each statement execute function catalog.bump_publication_revision();

revoke all on catalog.staff_media_upload_grants, catalog.content_artworks from public;
revoke all on catalog.media_artwork_audit from public;
revoke insert, update, delete, truncate, references, trigger
  on catalog.staff_media_upload_grants, catalog.content_artworks from cineverse_catalog_runtime;
revoke all on function catalog.guard_content_artwork_mutation() from public;
revoke all on function catalog.can_upload_staff_media(text) from public;
revoke all on function catalog.can_read_staff_media_preview(text) from public;
revoke all on function catalog.apply_staff_media_rights(uuid, text, timestamptz) from public;
revoke all on function catalog.audit_media_rights_change() from public;
revoke all on function catalog.audit_media_artwork_change() from public;
revoke all on function catalog.require_current_catalog_media_rights() from public;

grant insert (
  id, bucket_id, object_path, alt_text, media_type, width, height,
  rights_owner, license_reference, rights_start, rights_end
) on catalog.media_assets to cineverse_catalog_runtime;
grant insert, delete on catalog.movie_artworks, catalog.content_artworks to cineverse_catalog_runtime;
grant select, insert on catalog.staff_media_upload_grants to cineverse_catalog_runtime;
grant update (preview_until) on catalog.staff_media_upload_grants to cineverse_catalog_runtime;
grant select on catalog.content_artworks, catalog.media_artwork_audit to cineverse_catalog_runtime;
revoke insert, update, delete, truncate, references, trigger on catalog.media_artwork_audit
  from cineverse_catalog_runtime;
grant update (consumed_at) on catalog.staff_media_upload_grants to cineverse_catalog_runtime;
grant execute on function catalog.apply_staff_media_rights(uuid, text, timestamptz)
  to cineverse_catalog_runtime;
grant execute on function catalog.can_upload_staff_media(text) to anon, authenticated;
grant execute on function catalog.can_read_staff_media_preview(text) to anon, authenticated;
grant usage on schema catalog to anon, authenticated;

reset role;
create policy catalog_staff_media_upload
  on storage.objects
  for insert
  to anon, authenticated
  with check (
    bucket_id = 'catalog-private'
    and catalog.can_upload_staff_media(name)
  );

create policy catalog_staff_media_preview
  on storage.objects
  for select
  to anon, authenticated
  using (
    bucket_id = 'catalog-private'
    and catalog.can_read_staff_media_preview(name)
  );

commit;
