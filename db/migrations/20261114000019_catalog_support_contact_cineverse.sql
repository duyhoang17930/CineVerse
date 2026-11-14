-- Published support content (FAQ, contact page, cinema price notes) still carried Galaxy's support
-- contacts. Replace them with CineVerse's (placeholder numbers, matching the footer):
--   hotro@galaxystudio.vn -> hotro@cineverse.vn, hotline 19002224 -> 00000000,
--   028.39.333.303 -> 000.00.000.000, facebook.com/galaxycine -> facebook.com.
-- Publishes a new version of each affected entry and archives the old one; skips entries that
-- already have a newer (e.g. staff draft) version.
begin;
set local role cineverse_catalog_owner;
select set_config('cineverse.reason_code', 'support-contact-cineverse-2026-11-14', true);
create temporary table contact_versions (id uuid, old_id uuid) on commit drop;
create function pg_temp.cineverse_contact(value text) returns text language sql immutable as $$
  select replace(replace(replace(replace(replace(value,
    'hotro@galaxystudio.vn', 'hotro@cineverse.vn'),
    'www.facebook.com/galaxycine', 'www.facebook.com'),
    'facebook.com/galaxycine', 'facebook.com'),
    '028.39.333.303', '000.00.000.000'),
    '19002224', '00000000')
$$;
do $fix$
declare entry catalog.content_entries%rowtype; created_id uuid;
begin
  perform set_config('cineverse.permission', 'catalog.content.edit', true);
  for entry in
    select current.* from catalog.content_entries current
    where current.status = 'published'
      and concat_ws(' ', current.title, current.summary, current.body_markdown)
        ~* 'galaxystudio\.vn|19002224|facebook\.com/galaxycine|028\.39\.333\.303'
      and not exists (
        select 1 from catalog.content_entries newer
        where newer.version_group_id = current.version_group_id and newer.version > current.version
      )
  loop
    insert into catalog.content_entries (kind, slug, locale, version_group_id, version, title, summary,
      body_markdown, category, source_owner, source_reference, effective_at, valid_until)
    values (entry.kind, entry.slug, entry.locale, entry.version_group_id, entry.version + 1,
      pg_temp.cineverse_contact(entry.title), pg_temp.cineverse_contact(entry.summary),
      pg_temp.cineverse_contact(entry.body_markdown), entry.category, entry.source_owner,
      entry.source_reference, entry.effective_at, entry.valid_until)
    returning id into created_id;
    insert into catalog.content_artworks (content_id, asset_id, variant, position)
      select created_id, asset_id, variant, position from catalog.content_artworks where content_id = entry.id;
    insert into catalog.source_media_references (content_id, media_kind, source_url, source_page_url,
      source_owner, rights_status, captured_at, cloudinary_url, position)
      select created_id, media_kind, source_url, source_page_url, source_owner, rights_status, captured_at,
        cloudinary_url, position
      from catalog.source_media_references where content_id = entry.id;
    insert into contact_versions values (created_id, entry.id);
  end loop;
end $fix$;
select set_config('cineverse.permission', 'catalog.content.review', true);
update catalog.content_entries set status = 'in_review', updated_at = clock_timestamp()
  where id in (select id from contact_versions);
select set_config('cineverse.permission', 'catalog.content.publish', true);
update catalog.content_entries set status = 'published', published_at = clock_timestamp(), updated_at = clock_timestamp()
  where id in (select id from contact_versions);
select set_config('cineverse.permission', 'catalog.content.archive', true);
update catalog.content_entries set status = 'archived', updated_at = clock_timestamp()
  where id in (select old_id from contact_versions);
select c.slug, c.version from catalog.content_entries c join contact_versions v on v.id = c.id order by c.slug;
reset role;
commit;
