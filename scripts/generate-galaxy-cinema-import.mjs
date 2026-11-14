// Offline import preparation only. Sources were read through the web browsing tool.
// This script makes no HTTP/browser requests and does not apply database mutations.
import { readFile, writeFile } from 'node:fs/promises'
const source = JSON.parse(await readFile(new URL('../db/imports/galaxy-cinemas-2026-11-14.json', import.meta.url), 'utf8'))
const quote = value => value == null ? 'null' : `'${String(value).replaceAll("'", "''")}'`
const rows = source.venues.map(values => Object.fromEntries(source.venueColumns.map((key, i) => [key, values[i]])))
if (rows.length !== 32 || new Set(rows.map(row => row.slug)).size !== 32) throw new Error('Expected 32 unique cinema records')
const cities = new Set(source.cities.map(([slug]) => slug))
for (const row of rows) {
  if (!cities.has(row.city) || !row.address || row.facilities.some(f => !source.facilityNames[f])) throw new Error(`Invalid venue ${row.slug}`)
}
const venueUrl = row => `https://www.galaxycine.vn/rap-gia-ve/${row.sourceSlug}/`
const header = '-- Generated from db/imports/galaxy-cinemas-2026-11-14.json. Review sources and limitations there.\n'
const cinema = `${header}begin;
set local role cineverse_cinema_owner;
select set_config('cineverse.reason_code', 'galaxy-cinema-import-2026-11-14', true);
select set_config('cineverse.permission', 'cinema.venues.manage', true);
create temporary table imported_cities (slug text, name text) on commit drop;
insert into imported_cities values ${source.cities.map(row => `(${row.map(quote).join(',')})`).join(',\n')};
create temporary table created_cities (id uuid) on commit drop;
with added as (
  insert into cinema.cities (slug,name,timezone,country_code,source_owner,source_reference)
  select slug,name,'Asia/Ho_Chi_Minh','VN','Galaxy Cinema',${quote(source.directorySource)} from imported_cities
  on conflict (slug) do nothing returning id
) insert into created_cities select id from added;
update cinema.cities set status='in_review',updated_at=clock_timestamp() where id in (select id from created_cities);
update cinema.cities set status='published',published_at=clock_timestamp(),updated_at=clock_timestamp() where id in (select id from created_cities);
create temporary table imported_venues (slug text,city_slug text,name text,address text,source_url text) on commit drop;
insert into imported_venues values ${rows.map(row => `(${[row.slug,row.city,row.name,row.address,venueUrl(row)].map(quote).join(',')})`).join(',\n')};
create temporary table created_venues (id uuid) on commit drop;
with added as (
  insert into cinema.venues (city_id,slug,name,address,phone,website_url,source_owner,source_reference)
  select city.id,seed.slug,seed.name,seed.address,'19002224',seed.source_url,'Galaxy Cinema',seed.source_url
  from imported_venues seed join cinema.cities city on city.slug=seed.city_slug
  on conflict (slug) do nothing returning id
) insert into created_venues select id from added;
-- Existing venue IDs, ownership, staff edits, and lifecycle state remain intact.
update cinema.venues venue set phone=coalesce(venue.phone,'19002224'),website_url=coalesce(venue.website_url,seed.source_url),updated_at=clock_timestamp()
from imported_venues seed where venue.slug=seed.slug and venue.status <> 'archived' and (venue.phone is null or venue.website_url is null);
insert into cinema.facilities (slug,locale,name) values ${Object.entries(source.facilityNames).map(([slug,name])=>`(${quote(slug)},'vi',${quote(name)})`).join(',\n')} on conflict do nothing;
insert into cinema.venue_facilities (venue_id,facility_slug,locale)
select venue.id,seed.facility,'vi' from (values ${rows.flatMap(row=>row.facilities.map(f=>`(${quote(row.slug)},${quote(f)})`)).join(',\n')}) seed(slug,facility)
join cinema.venues venue on venue.slug=seed.slug and venue.id in (select id from created_venues) on conflict do nothing;
insert into cinema.venue_contacts (venue_id,kind,label,value,position)
select venue.id,'website','Galaxy Cinema',seed.source_url,0 from imported_venues seed join cinema.venues venue on venue.slug=seed.slug and venue.id in (select id from created_venues) on conflict do nothing;
update cinema.venues set status='in_review',updated_at=clock_timestamp() where id in (select id from created_venues);
update cinema.venues set status='published',published_at=clock_timestamp(),updated_at=clock_timestamp() where id in (select id from created_venues);
reset role;
commit;
`
const contents = []
for (const row of rows) {
  const supplemental = source.supplementalSources[row.slug] ?? []
  const attribution = `Nguồn: ${[venueUrl(row),...supplemental].join('\n')}\n\nĐối chiếu ngày ${source.capturedAt}.`
  const facilities = row.facilities.length ? `Tiện ích được công bố: ${row.facilities.map(slug=>source.facilityNames[slug]).join(' · ')}.` : ''
  contents.push({slug:`cinema-info-${row.slug}`,title:row.name,summary:row.description,body:[row.description,facilities,attribution].filter(Boolean).join('\n\n'),category:row.special?'cinema-special':'cinema-profile',url:venueUrl(row)})
  const amount = row.happyDayVnd == null ? 'Trang Happy Day đã đối chiếu chưa công bố mức giá cho cụm rạp này. Xem bảng giá hiện hành tại trang rạp hoặc liên hệ 19002224.' : `Giá tham khảo Happy Day: ${new Intl.NumberFormat('vi-VN').format(row.happyDayVnd)} VNĐ/vé 2D vào thứ Ba.`
  contents.push({slug:`cinema-prices-${row.slug}`,title:`Giá vé - ${row.name}`,summary:amount,body:`${amount}\n\n${source.priceConditions}\n\n${source.pricePolicy}\n\nBảng giá thông thường được Galaxy công bố dưới dạng ảnh trên trang rạp; chưa được nhập thành quy tắc tính tiền. Giá cuối cùng cần kiểm tra theo suất chiếu, hạng ghế và điều kiện áp dụng.\n\nNguồn bảng giá rạp: ${venueUrl(row)}\n\nNguồn ưu đãi: ${source.priceSource}\n\nNguồn chính sách: ${source.pricePolicySource}\n\nĐối chiếu ngày ${source.capturedAt}.`,category:'cinema-pricing',url:source.priceSource})
}
for (const [slug,title,path,summary,body] of source.experiences) contents.push({slug,title,summary,body,category:'experience',url:`https://www.galaxycine.vn/rap-gia-ve/premium-hall/${path}/`})
const catalog = `${header}begin;
set local role cineverse_catalog_owner;
select set_config('cineverse.reason_code', 'galaxy-cinema-import-2026-11-14', true);
create temporary table imported_content (slug text,title text,summary text,body text,category text,source_url text) on commit drop;
insert into imported_content values ${contents.map(row=>`(${[row.slug,row.title,row.summary,row.body,row.category,row.url].map(quote).join(',')})`).join(',\n')};
create temporary table created_content (id uuid,old_id uuid) on commit drop;
do $import$
declare seed record; previous catalog.content_entries%rowtype; created_id uuid; next_version integer;
begin
for seed in select * from imported_content loop
  select * into previous from catalog.content_entries where kind='service' and locale='vi' and slug=seed.slug order by version desc limit 1;
  if previous.id is not null and previous.title=seed.title and previous.summary is not distinct from seed.summary and previous.body_markdown=seed.body and previous.category=seed.category and previous.status='published' then continue; end if;
  if previous.id is not null and previous.status <> 'published' then raise exception 'Refusing to supersede staff draft/archived content: %',seed.slug; end if;
  select coalesce(max(version),0)+1 into next_version from catalog.content_entries where kind='service' and locale='vi' and slug=seed.slug;
  perform set_config('cineverse.permission','catalog.content.edit',true);
  insert into catalog.content_entries (kind,slug,locale,version_group_id,version,title,summary,body_markdown,category,source_owner,source_reference)
  values ('service',seed.slug,'vi',coalesce(previous.version_group_id,gen_random_uuid()),next_version,seed.title,seed.summary,seed.body,seed.category,'Galaxy Cinema',seed.source_url) returning id into created_id;
  if previous.id is not null then
    insert into catalog.content_artworks (content_id,asset_id,variant,position)
    select created_id,asset_id,variant,position from catalog.content_artworks where content_id=previous.id;
    insert into catalog.source_media_references (content_id,media_kind,source_url,source_page_url,source_owner,rights_status,captured_at,cloudinary_url,position)
    select created_id,media_kind,source_url,source_page_url,source_owner,rights_status,captured_at,cloudinary_url,position from catalog.source_media_references where content_id=previous.id;
  end if;
  insert into created_content values (created_id,previous.id);
end loop;
end $import$;
select set_config('cineverse.permission','catalog.content.review',true);
update catalog.content_entries set status='in_review',updated_at=clock_timestamp() where id in (select id from created_content);
select set_config('cineverse.permission','catalog.content.publish',true);
update catalog.content_entries set status='published',published_at=clock_timestamp(),updated_at=clock_timestamp() where id in (select id from created_content);
select set_config('cineverse.permission','catalog.content.archive',true);
update catalog.content_entries set status='archived',updated_at=clock_timestamp() where id in (select old_id from created_content where old_id is not null);
reset role;
commit;
`
await writeFile(new URL('../db/migrations/20261114000002_galaxy_cinema_directory.sql',import.meta.url),cinema,'utf8')
await writeFile(new URL('../db/migrations/20261114000003_galaxy_cinema_content.sql',import.meta.url),catalog,'utf8')
console.log(JSON.stringify({cities:source.cities.length,venues:rows.length,specialVenues:rows.filter(r=>r.special).length,priceReferences:rows.filter(r=>r.happyDayVnd!=null).length,contentEntries:contents.length}))
