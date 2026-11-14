import { writeFile } from 'node:fs/promises'
// Source URLs/emails and immutable rights/audit history are not application branding.
const normalize = `create or replace function pg_temp.cineverse_text(value text) returns text language plpgsql as $brand$
declare remaining text := value; result text := ''; token text; start_at integer;
begin
 if value is null then return null; end if;
 loop
  token := (regexp_match(remaining, '(https?://[^[:space:]<>"'']+|[[:alnum:]._%+-]+@[[:alnum:].-]+)'))[1];
  if token is null then return result || regexp_replace(remaining, '\\mGalaxy\\M', 'CineVerse', 'gi'); end if;
  start_at := strpos(remaining,token);
  result := result || regexp_replace(substr(remaining,1,start_at-1),'\\mGalaxy\\M','CineVerse','gi') || token;
  remaining := substr(remaining,start_at+length(token));
 end loop;
end $brand$;`
const catalog = `begin;
set local role cineverse_catalog_owner;
select set_config('cineverse.reason_code','cineverse-brand-2026-11-14',true);
${normalize}
create temporary table branded_records (table_name text,id uuid,old_id uuid) on commit drop;
do $versions$
declare entity text; old_record record; created_id uuid; columns_sql text; values_sql text; text_condition text; child record; child_columns text; child_values text;
begin
 foreach entity in array array['movies','content_entries'] loop
  text_condition := case entity when 'movies' then '(title ~* ''\\mGalaxy\\M'' or synopsis ~* ''\\mGalaxy\\M'')' else '(title ~* ''\\mGalaxy\\M'' or summary ~* ''\\mGalaxy\\M'' or body_markdown ~* ''\\mGalaxy\\M'')' end;
  select string_agg(format('%I',column_name),',' order by ordinal_position),
   string_agg(case column_name
    when 'id' then 'gen_random_uuid()' when 'status' then '''draft''' when 'published_at' then 'null'
    when 'version' then 'old.version+1' when 'created_at' then 'clock_timestamp()' when 'updated_at' then 'clock_timestamp()'
    when 'title' then 'pg_temp.cineverse_text(old.title)' when 'synopsis' then 'pg_temp.cineverse_text(old.synopsis)'
    when 'summary' then 'pg_temp.cineverse_text(old.summary)' when 'body_markdown' then 'pg_temp.cineverse_text(old.body_markdown)'
    else format('old.%I',column_name) end,',' order by ordinal_position)
   into columns_sql,values_sql from information_schema.columns
   where table_schema='catalog' and table_name=entity and is_generated='NEVER' and is_identity='NO';
  for old_record in execute format('select current.* from catalog.%I current where status=''published'' and %s and not exists (select 1 from catalog.%I newer where newer.version_group_id=current.version_group_id and newer.version>current.version)',entity,text_condition,entity) loop
   perform set_config('cineverse.permission','catalog.content.edit',true);
   execute format('insert into catalog.%I (%s) select %s from catalog.%I old where id=$1 returning id',entity,columns_sql,values_sql,entity) into created_id using old_record.id;
   for child in select * from (values ('movies','movie_genres','movie_id'),('movies','movie_artworks','movie_id'),('movies','movie_credits','movie_id'),('movies','source_media_references','movie_id'),('content_entries','content_artworks','content_id'),('content_entries','source_media_references','content_id')) x(parent,child_table,parent_column) where parent=entity loop
    select string_agg(format('%I',column_name),',' order by ordinal_position),string_agg(case when column_name=child.parent_column then '$2' else format('%I',column_name) end,',' order by ordinal_position)
     into child_columns,child_values from information_schema.columns where table_schema='catalog' and table_name=child.child_table and column_name<>'id' and is_generated='NEVER' and is_identity='NO';
    execute format('insert into catalog.%I (%s) select %s from catalog.%I where %I=$1',child.child_table,child_columns,child_values,child.child_table,child.parent_column) using old_record.id,created_id;
   end loop;
   insert into branded_records values(entity,created_id,old_record.id);
  end loop;
  perform set_config('cineverse.permission','catalog.content.review',true);
  execute format('update catalog.%I set status=''in_review'',updated_at=clock_timestamp() where id in (select id from branded_records where table_name=$1)',entity) using entity;
  perform set_config('cineverse.permission','catalog.content.publish',true);
  execute format('update catalog.%I set status=''published'',published_at=clock_timestamp(),updated_at=clock_timestamp() where id in (select id from branded_records where table_name=$1)',entity) using entity;
  perform set_config('cineverse.permission','catalog.content.archive',true);
  execute format('update catalog.%I set status=''archived'',updated_at=clock_timestamp() where id in (select old_id from branded_records where table_name=$1)',entity) using entity;
 end loop;
end $versions$;
select table_name,count(*) from branded_records group by table_name;
reset role;
commit;
`
const cinema = `begin;
set local role cineverse_cinema_owner;
select set_config('cineverse.reason_code','cineverse-brand-2026-11-14',true);
select set_config('cineverse.permission','cinema.venues.manage',true);
${normalize}
update cinema.venues set name=pg_temp.cineverse_text(name),updated_at=clock_timestamp() where status<>'archived' and name ~* '\\mGalaxy\\M';
update cinema.auditoriums set name=pg_temp.cineverse_text(name),updated_at=clock_timestamp() where status<>'archived' and name ~* '\\mGalaxy\\M';
reset role;
commit;
`
const retail = `begin;
set local role cineverse_retail_owner;
select set_config('cineverse.reason_code','cineverse-brand-2026-11-14',true);
${normalize}
update retail.products set title=pg_temp.cineverse_text(title),description=pg_temp.cineverse_text(description),updated_at=clock_timestamp() where status<>'archived' and (title ~* '\\mGalaxy\\M' or description ~* '\\mGalaxy\\M');
reset role;
commit;
`
for (const [name, sql] of [
  ['20261114000011_catalog_cineverse_brand.sql', catalog],
  ['20261114000012_cinema_cineverse_brand.sql', cinema],
  ['20261114000013_retail_cineverse_brand.sql', retail],
])
  await writeFile('db/migrations/' + name, sql, 'utf8')
