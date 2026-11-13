begin;

set local role cineverse_catalog_owner;
select set_config('cineverse.reason_code', 'archive-movies-missing-art-or-trailer', true);

create temporary table galaxy_movie_groups_missing_art_or_trailer on commit drop as
with latest as (
  select distinct on (movie.version_group_id)
    movie.id,
    movie.version_group_id,
    movie.status
  from catalog.movies movie
  where movie.locale = 'vi'
  order by movie.version_group_id, movie.version desc, movie.updated_at desc
)
select latest.version_group_id
from latest
where latest.status = 'published'
  and (
    (
      not exists (
        select 1
        from catalog.source_media_references media
        where media.movie_id = latest.id
          and media.media_kind in ('poster', 'landscape', 'cover')
      )
      and not exists (
        select 1
        from catalog.movie_artworks artwork
        join catalog.media_assets asset on asset.id = artwork.asset_id
        where artwork.movie_id = latest.id
          and artwork.variant in ('poster', 'landscape', 'hero')
          and asset.rights_status = 'approved'
      )
    )
    or not exists (
      select 1
      from catalog.source_media_references media
      where media.movie_id = latest.id
        and media.media_kind = 'trailer'
    )
  );

select set_config('cineverse.permission', 'catalog.content.archive', true);
update catalog.movies movie
set status = 'archived', updated_at = clock_timestamp()
where movie.status = 'published'
  and movie.version_group_id in (
    select version_group_id from galaxy_movie_groups_missing_art_or_trailer
  );

reset role;
commit;
