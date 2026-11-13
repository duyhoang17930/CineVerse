begin;

set local role cineverse_catalog_owner;

create table catalog.source_media_references (
  id uuid primary key default gen_random_uuid(),
  movie_id uuid references catalog.movies (id) on delete cascade,
  content_id uuid references catalog.content_entries (id) on delete cascade,
  media_kind text not null check (media_kind in ('poster', 'landscape', 'trailer', 'cover')),
  source_url text not null check (source_url ~ '^https://'),
  source_page_url text not null check (source_page_url ~ '^https://www\.galaxycine\.vn/'),
  source_owner text not null default 'Galaxy Cinema' check (char_length(source_owner) <= 160),
  rights_status text not null default 'reference_only'
    check (rights_status in ('reference_only', 'licensed', 'rejected')),
  captured_at timestamptz not null default now(),
  constraint source_media_exactly_one_owner check ((movie_id is null) <> (content_id is null)),
  constraint source_media_trailer_host check (
    media_kind <> 'trailer' or source_url ~ '^https://(www\.)?youtube\.com/watch\?v=|^https://youtu\.be/'
  ),
  constraint source_media_owner_kind_unique unique nulls not distinct (movie_id, content_id, media_kind)
);

create index source_media_content_idx on catalog.source_media_references (content_id, media_kind);
create index source_media_movie_idx on catalog.source_media_references (movie_id, media_kind);

comment on table catalog.source_media_references is
  'External media URLs imported as source references; media files are not copied into CineVerse.';
comment on column catalog.source_media_references.rights_status is
  'reference_only records identify Galaxy Cinema URLs and do not claim a local reuse license.';

reset role;
commit;
