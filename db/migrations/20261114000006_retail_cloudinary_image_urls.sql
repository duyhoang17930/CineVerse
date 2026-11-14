-- Retail product images can live in Cloudinary instead of the local media volume.
-- storage_path stays as the image's immutable object key (it is also the Cloudinary public ID
-- under retail/retail-private/); cloudinary_url is the signed Cloudinary delivery URL that the
-- storefront and staff console use directly. It can be set once, from null, and is then immutable.
begin;

alter table retail.product_images
  add column cloudinary_url text
    check (cloudinary_url is null or (
      char_length(cloudinary_url) <= 2048 and cloudinary_url ~ '^https://res\.cloudinary\.com/\S+$'));

-- The runtime role has column-level grants; let it record the URL when it uploads to Cloudinary.
grant select, insert (cloudinary_url), update (cloudinary_url)
  on retail.product_images to cineverse_retail_runtime;

create or replace function retail.protect_product_image()
  returns trigger
  language plpgsql
  set search_path to 'pg_catalog', 'retail'
as $function$
declare
  product_status text;
begin
  select status into product_status from retail.products where id = coalesce(new.product_id, old.product_id);
  if tg_op = 'DELETE' then
    if product_status = 'draft' and current_setting('cineverse.retail_draft_delete', true) = 'on' then
      return old;
    end if;
    raise exception 'Product image history must be retained';
  end if;
  if product_status = 'archived' then raise exception 'Archived product images are immutable'; end if;
  if tg_op = 'INSERT' then
    if new.status <> 'active' then raise exception 'New product images must be active'; end if;
    return new;
  end if;
  if old.status = 'removed' then raise exception 'Removed product images are immutable'; end if;
  if old.cloudinary_url is not null and new.cloudinary_url is distinct from old.cloudinary_url then
    raise exception 'Product image Cloudinary URL is immutable once set';
  end if;
  if (to_jsonb(old) - 'alt_text' - 'position' - 'rights_owner' - 'rights_reference' - 'status'
        - 'updated_at' - 'removed_at' - 'cloudinary_url') is distinct from
     (to_jsonb(new) - 'alt_text' - 'position' - 'rights_owner' - 'rights_reference' - 'status'
        - 'updated_at' - 'removed_at' - 'cloudinary_url') then
    raise exception 'Product image files are immutable';
  end if;
  return new;
end;
$function$;

commit;
