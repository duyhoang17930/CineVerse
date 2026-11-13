begin;

set local role cineverse_catalog_owner;

create trigger source_media_revision
  after insert or update or delete on catalog.source_media_references
  for each statement execute function catalog.bump_publication_revision();

reset role;
commit;
