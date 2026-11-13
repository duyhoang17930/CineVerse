begin;

set local role cineverse_catalog_owner;

alter table catalog.source_media_references
  add column cloudinary_url text
  check (cloudinary_url is null or cloudinary_url ~ '^https://');

comment on column catalog.source_media_references.cloudinary_url is
  'Authenticated Cloudinary delivery URL for a copied image; source_url remains the original provider URL.';

reset role;
commit;
