-- Footer: replace the Galaxy company details with CineVerse's own (placeholder registration and phone
-- numbers until real ones are provided) and point the social links at generic platform homepages.
-- Publishes a new version of each entry and archives the previous one. Skips an entry if a newer
-- (e.g. staff draft) version already exists.
begin;
set local role cineverse_catalog_owner;
select set_config('cineverse.reason_code', 'footer-company-social-2026-11-14', true);
create temporary table footer_update (slug text primary key, title text, body text) on commit drop;
insert into footer_update values
  ('footer-company-info', 'Công ty Cổ phần Đạt Huy Hoàng',
   E'MST: 0000000000\n\n52 Nguyễn Lương Bằng, Liên Chiểu, Đà Nẵng, Việt Nam\n\nĐiện thoại: 000.00.000.000 · Hotline: 00000000 (9:00–22:00)\n\nEmail: hotro@cineverse.vn'),
  ('footer-social-facebook', 'Facebook', 'https://www.facebook.com/'),
  ('footer-social-instagram', 'Instagram', 'https://www.instagram.com/'),
  ('footer-social-youtube', 'YouTube', 'https://www.youtube.com/');
create temporary table footer_versions (id uuid, old_id uuid) on commit drop;
do $fix$
declare entry catalog.content_entries%rowtype; target footer_update%rowtype; created_id uuid;
begin
  perform set_config('cineverse.permission', 'catalog.content.edit', true);
  for target in select * from footer_update loop
    select current.* into entry from catalog.content_entries current
    where current.slug = target.slug and current.kind = 'service' and current.status = 'published'
      and not exists (
        select 1 from catalog.content_entries newer
        where newer.version_group_id = current.version_group_id and newer.version > current.version
      );
    if not found then
      raise notice 'skipped %', target.slug;
      continue;
    end if;
    if entry.title = target.title and entry.body_markdown = target.body then
      continue;
    end if;
    insert into catalog.content_entries (kind, slug, locale, version_group_id, version, title, summary,
      body_markdown, category, source_owner, source_reference, effective_at, valid_until)
    values (entry.kind, entry.slug, entry.locale, entry.version_group_id, entry.version + 1, target.title,
      entry.summary, target.body, entry.category, 'CineVerse', coalesce(entry.source_reference, 'cineverse-footer'), entry.effective_at, entry.valid_until)
    returning id into created_id;
    insert into footer_versions values (created_id, entry.id);
  end loop;
end $fix$;
select set_config('cineverse.permission', 'catalog.content.review', true);
update catalog.content_entries set status = 'in_review', updated_at = clock_timestamp()
  where id in (select id from footer_versions);
select set_config('cineverse.permission', 'catalog.content.publish', true);
update catalog.content_entries set status = 'published', published_at = clock_timestamp(), updated_at = clock_timestamp()
  where id in (select id from footer_versions);
select set_config('cineverse.permission', 'catalog.content.archive', true);
update catalog.content_entries set status = 'archived', updated_at = clock_timestamp()
  where id in (select old_id from footer_versions);
select slug, version, status, title from catalog.content_entries
  where slug in (select slug from footer_update) and status = 'published' order by slug;
reset role;
commit;
