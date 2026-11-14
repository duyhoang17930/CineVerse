-- Published content entries were authored with literal "\n" escape sequences instead of line breaks
-- (visible in the site footer). Publish a corrected version of each affected entry and archive the old one.
begin;
set local role cineverse_catalog_owner;
select set_config('cineverse.reason_code', 'content-literal-newline-fix-2026-11-14', true);
create temporary table corrected_content (id uuid, old_id uuid) on commit drop;
do $fix$
declare entry catalog.content_entries%rowtype; created_id uuid;
begin
  perform set_config('cineverse.permission', 'catalog.content.edit', true);
  for entry in
    select current.* from catalog.content_entries current
    where current.status = 'published'
      and (position('\n' in current.body_markdown) > 0 or position('\n' in coalesce(current.summary, '')) > 0)
      and not exists (
        select 1 from catalog.content_entries newer
        where newer.version_group_id = current.version_group_id and newer.version > current.version
      )
  loop
    insert into catalog.content_entries (kind, slug, locale, version_group_id, version, title, summary,
      body_markdown, category, source_owner, source_reference, effective_at, valid_until)
    values (entry.kind, entry.slug, entry.locale, entry.version_group_id, entry.version + 1, entry.title,
      replace(entry.summary, '\n', E'\n'), replace(entry.body_markdown, '\n', E'\n'), entry.category,
      entry.source_owner, entry.source_reference, entry.effective_at, entry.valid_until)
    returning id into created_id;
    insert into catalog.content_artworks (content_id, asset_id, variant, position)
      select created_id, asset_id, variant, position from catalog.content_artworks where content_id = entry.id;
    insert into catalog.source_media_references (content_id, media_kind, source_url, source_page_url,
      source_owner, rights_status, captured_at, cloudinary_url, position)
      select created_id, media_kind, source_url, source_page_url, source_owner, rights_status, captured_at,
        cloudinary_url, position
      from catalog.source_media_references where content_id = entry.id;
    insert into corrected_content values (created_id, entry.id);
  end loop;
end $fix$;
select set_config('cineverse.permission', 'catalog.content.review', true);
update catalog.content_entries set status = 'in_review', updated_at = clock_timestamp()
  where id in (select id from corrected_content);
select set_config('cineverse.permission', 'catalog.content.publish', true);
update catalog.content_entries set status = 'published', published_at = clock_timestamp(), updated_at = clock_timestamp()
  where id in (select id from corrected_content);
select set_config('cineverse.permission', 'catalog.content.archive', true);
update catalog.content_entries set status = 'archived', updated_at = clock_timestamp()
  where id in (select old_id from corrected_content);
reset role;
commit;
