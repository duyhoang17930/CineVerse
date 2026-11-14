begin;
set local role cineverse_cinema_owner;
select set_config('cineverse.reason_code','cineverse-brand-2026-11-14',true);
select set_config('cineverse.permission','cinema.venues.manage',true);
create or replace function pg_temp.cineverse_text(value text) returns text language plpgsql as $brand$
declare remaining text := value; result text := ''; token text; start_at integer;
begin
 if value is null then return null; end if;
 loop
  token := (regexp_match(remaining, '(https?://[^[:space:]<>"'']+|[[:alnum:]._%+-]+@[[:alnum:].-]+)'))[1];
  if token is null then return result || regexp_replace(remaining, '\mGalaxy\M', 'CineVerse', 'gi'); end if;
  start_at := strpos(remaining,token);
  result := result || regexp_replace(substr(remaining,1,start_at-1),'\mGalaxy\M','CineVerse','gi') || token;
  remaining := substr(remaining,start_at+length(token));
 end loop;
end $brand$;
update cinema.venues set name=pg_temp.cineverse_text(name),updated_at=clock_timestamp() where status<>'archived' and name ~* '\mGalaxy\M';
update cinema.auditoriums set name=pg_temp.cineverse_text(name),updated_at=clock_timestamp() where status<>'archived' and name ~* '\mGalaxy\M';
reset role;
commit;
