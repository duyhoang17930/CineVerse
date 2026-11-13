-- Retail staff management: product/variant drafts, immutable price versions with validity
-- windows, an append-only inventory movement ledger, staff idempotency, and an append-only
-- audit trail. Physical deletes stay blocked except for an unreferenced draft product removed
-- through the audited owner function below.
begin;

set local role cineverse_retail_owner;

-- ---------------------------------------------------------------- audit + idempotency

create table retail.staff_audit_log (
  id bigint generated always as identity primary key,
  entity_type text not null check (entity_type in ('product', 'variant', 'price', 'image')),
  entity_id uuid not null,
  product_id uuid,
  action text not null check (action in ('created', 'updated', 'published', 'archived', 'removed', 'deleted')),
  from_status text,
  to_status text,
  changes jsonb not null default '{}'::jsonb check (jsonb_typeof(changes) = 'object'),
  actor_id uuid,
  permission_name text check (permission_name is null or permission_name ~ '^[a-z]+(\.[a-z_]+)+$'),
  reason_code text check (reason_code is null or reason_code ~ '^[A-Za-z0-9._:-]{1,80}$'),
  request_id uuid,
  occurred_at timestamptz not null default clock_timestamp()
);
create index retail_staff_audit_product_idx on retail.staff_audit_log (product_id, occurred_at desc, id desc);
create index retail_staff_audit_entity_idx on retail.staff_audit_log (entity_type, entity_id, occurred_at desc);

create table retail.staff_idempotency (
  staff_id uuid not null,
  key_hash text not null check (key_hash ~ '^[a-f0-9]{64}$'),
  request_fingerprint text not null check (request_fingerprint ~ '^[a-f0-9]{64}$'),
  entity_type text not null check (entity_type in ('product', 'variant', 'price', 'inventory_movement', 'image')),
  entity_id uuid not null,
  action text not null check (action ~ '^[a-z_]{1,40}$'),
  created_at timestamptz not null default clock_timestamp(),
  primary key (staff_id, key_hash)
);
create index retail_staff_idempotency_created_idx on retail.staff_idempotency (created_at);

-- ---------------------------------------------------------------- inventory ledger

create table retail.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  variant_id uuid not null references retail.product_variants (id) on delete restrict,
  delta integer not null check (delta <> 0 and delta between -100000 and 100000),
  available_before integer not null check (available_before >= 0),
  available_after integer not null check (available_after >= 0),
  reserved_quantity integer not null check (reserved_quantity >= 0),
  reason_code text not null check (reason_code in ('restock', 'return', 'damage', 'loss', 'correction', 'count')),
  note text check (note is null or char_length(note) between 1 and 500),
  actor_id uuid not null,
  request_id uuid not null,
  idempotency_key_hash char(64) not null check (idempotency_key_hash ~ '^[a-f0-9]{64}$'),
  created_at timestamptz not null default clock_timestamp(),
  check (available_after = available_before + delta),
  check (
    (reason_code in ('restock', 'return') and delta > 0) or
    (reason_code in ('damage', 'loss') and delta < 0) or
    reason_code in ('correction', 'count')
  ),
  unique (actor_id, idempotency_key_hash)
);
create index retail_inventory_movements_variant_idx
  on retail.inventory_movements (variant_id, created_at desc, id desc);

create function retail.reject_append_only_mutation()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  raise exception '% is append-only', tg_table_name;
end;
$$;

create trigger staff_audit_log_append_only before update or delete on retail.staff_audit_log
  for each row execute function retail.reject_append_only_mutation();
create trigger staff_audit_log_no_truncate before truncate on retail.staff_audit_log
  for each statement execute function retail.reject_append_only_mutation();
create trigger inventory_movements_append_only before update or delete on retail.inventory_movements
  for each row execute function retail.reject_append_only_mutation();
create trigger inventory_movements_no_truncate before truncate on retail.inventory_movements
  for each statement execute function retail.reject_append_only_mutation();

-- ---------------------------------------------------------------- relaxed lifecycle guards

-- Published products may revise descriptive fields (title, description, category) and the
-- primary image with its rights attribution (mirrored from retail.product_images); every change
-- is audited. Slug, source, and publication time stay immutable once published.
create or replace function retail.protect_published_product()
returns trigger
language plpgsql
set search_path = pg_catalog, retail
as $$
begin
  if tg_op = 'DELETE' then
    if old.status = 'draft' and current_setting('cineverse.retail_draft_delete', true) = 'on' then
      return old;
    end if;
    raise exception 'Product history must be retained';
  end if;
  if old.status = 'published' and
     (new.status not in ('published', 'archived') or
      (to_jsonb(old) - 'status' - 'updated_at' - 'title' - 'description' - 'category'
         - 'image_path' - 'rights_owner' - 'rights_reference' - 'rights_expires_at') is distinct from
      (to_jsonb(new) - 'status' - 'updated_at' - 'title' - 'description' - 'category'
         - 'image_path' - 'rights_owner' - 'rights_reference' - 'rights_expires_at')) then
    raise exception 'Published product terms are immutable';
  end if;
  if old.status = 'archived' and
     (new.status <> 'archived' or
      (to_jsonb(old) - 'updated_at') is distinct from (to_jsonb(new) - 'updated_at')) then
    raise exception 'Archived products are immutable';
  end if;
  return new;
end;
$$;

-- Variants may be added to draft or published products (they stay hidden until a price is
-- published). On a published product only the label may change; SKU is fixed. Archival is
-- terminal.
create or replace function retail.protect_product_variant()
returns trigger
language plpgsql
set search_path = pg_catalog, retail
as $$
declare
  product_status text;
begin
  select status into product_status from retail.products where id = coalesce(new.product_id, old.product_id);
  if tg_op = 'DELETE' then
    if product_status = 'draft' and current_setting('cineverse.retail_draft_delete', true) = 'on' then
      return old;
    end if;
    raise exception 'Product variant history must be retained';
  end if;
  if tg_op = 'INSERT' then
    if product_status not in ('draft', 'published') then
      raise exception 'Variants cannot be added to archived products';
    end if;
    if new.status <> 'active' then raise exception 'New variants must be active'; end if;
    return new;
  end if;
  if new.product_id is distinct from old.product_id then
    raise exception 'Variants cannot move between products';
  end if;
  if old.status = 'archived' and to_jsonb(old) is distinct from to_jsonb(new) then
    raise exception 'Archived product variants are immutable';
  end if;
  if product_status = 'published' and
     (to_jsonb(old) - 'status' - 'label') is distinct from (to_jsonb(new) - 'status' - 'label') then
    raise exception 'Published product variant SKUs are immutable';
  end if;
  if product_status = 'archived' and
     (new.status <> 'archived' or
      (to_jsonb(old) - 'status') is distinct from (to_jsonb(new) - 'status')) then
    raise exception 'Published product variants are immutable';
  end if;
  return new;
end;
$$;

-- A published price may only be archived, or have its open validity window closed once
-- (when a newer version supersedes it). Draft prices of a draft product may be removed with it.
create or replace function retail.protect_product_price()
returns trigger
language plpgsql
set search_path = pg_catalog, retail
as $$
declare
  product_status text;
begin
  if tg_op = 'DELETE' then
    select product.status into product_status
      from retail.product_variants variant
      join retail.products product on product.id = variant.product_id
      where variant.id = old.variant_id;
    if old.status in ('draft', 'archived') and old.published_at is null and product_status = 'draft'
       and current_setting('cineverse.retail_draft_delete', true) = 'on' then
      return old;
    end if;
    raise exception 'Product price history must be retained';
  end if;
  if old.status = 'published' then
    if new.status not in ('published', 'archived') or
       (to_jsonb(old) - 'status' - 'valid_until') is distinct from
       (to_jsonb(new) - 'status' - 'valid_until') then
      raise exception 'Published product prices are immutable';
    end if;
    if new.valid_until is distinct from old.valid_until and
       (old.valid_until is not null or new.valid_until is null or
        new.valid_until < transaction_timestamp()) then
      raise exception 'A published price window can only be closed once, at or after now';
    end if;
  end if;
  if old.status = 'archived' and
     (new.status <> 'archived' or to_jsonb(old) is distinct from to_jsonb(new)) then
    raise exception 'Archived product prices are immutable';
  end if;
  return new;
end;
$$;

-- Several published versions may coexist as long as their validity windows never overlap;
-- at most one published version per variant is open-ended.
drop index retail.product_prices_current_idx;
create unique index product_prices_open_published_idx
  on retail.product_prices (variant_id)
  where status = 'published' and valid_until is null;
create index product_prices_variant_window_idx
  on retail.product_prices (variant_id, valid_from desc)
  where status = 'published';

create or replace function retail.validate_product_price_publication()
returns trigger
language plpgsql
set search_path = pg_catalog, retail
as $$
declare
  product_is_published boolean;
begin
  if new.status = 'published' then
    new.published_at := coalesce(new.published_at, clock_timestamp());
    select product.status = 'published' and variant.status = 'active'
      into product_is_published
      from retail.product_variants variant
      join retail.products product on product.id = variant.product_id
      where variant.id = new.variant_id;
    if (tg_op = 'INSERT' or old.status <> 'published') and product_is_published is distinct from true then
      raise exception 'A product price requires a published product and active variant';
    end if;
    perform pg_advisory_xact_lock(hashtextextended('retail.price:' || new.variant_id::text, 0));
    if exists (
      select 1 from retail.product_prices other
      where other.variant_id = new.variant_id and other.id <> new.id and other.status = 'published'
        and tstzrange(other.valid_from, other.valid_until) && tstzrange(new.valid_from, new.valid_until)
    ) then
      raise exception 'Published price windows cannot overlap';
    end if;
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------- product images

-- Staff-managed product gallery stored in the private retail media bucket. Removal is a soft,
-- audited state change; the lowest-position active image is mirrored to
-- retail.products.image_path (with its rights attribution) by the service.
create table retail.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references retail.products (id) on delete restrict,
  storage_path text not null unique check (
    char_length(storage_path) between 1 and 500 and storage_path ~ '^products/[a-f0-9-]{36}/[a-f0-9-]{36}\.(jpg|png|webp|avif)$'),
  content_type text not null check (content_type in ('image/jpeg', 'image/png', 'image/webp', 'image/avif')),
  byte_size integer not null check (byte_size between 1 and 5242880),
  sha256 char(64) not null check (sha256 ~ '^[a-f0-9]{64}$'),
  alt_text text not null check (char_length(alt_text) between 1 and 300),
  position integer not null check (position between 0 and 999),
  rights_owner text not null check (char_length(rights_owner) between 1 and 160),
  rights_reference text not null check (char_length(rights_reference) between 1 and 500),
  status text not null default 'active' check (status in ('active', 'removed')),
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp(),
  removed_at timestamptz,
  check ((status = 'removed') = (removed_at is not null))
);
create index retail_product_images_product_idx
  on retail.product_images (product_id, position, created_at) where status = 'active';

create function retail.protect_product_image()
returns trigger
language plpgsql
set search_path = pg_catalog, retail
as $$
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
  if (to_jsonb(old) - 'alt_text' - 'position' - 'rights_owner' - 'rights_reference' - 'status'
        - 'updated_at' - 'removed_at') is distinct from
     (to_jsonb(new) - 'alt_text' - 'position' - 'rights_owner' - 'rights_reference' - 'status'
        - 'updated_at' - 'removed_at') then
    raise exception 'Product image files are immutable';
  end if;
  return new;
end;
$$;

create trigger product_images_guard before insert or update or delete on retail.product_images
  for each row execute function retail.protect_product_image();

-- ---------------------------------------------------------------- audit triggers

create function retail.audit_changes(old_row jsonb, new_row jsonb)
returns jsonb
language sql
immutable
set search_path = pg_catalog
as $$
  select coalesce(jsonb_object_agg(o.key, jsonb_build_object('from', o.value, 'to', n.value)), '{}'::jsonb)
  from jsonb_each(old_row) o
  join jsonb_each(new_row) n using (key)
  where o.value is distinct from n.value and o.key not in ('updated_at', 'published_at');
$$;

create function retail.audit_staff_change()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, retail
as $$
declare
  entity text;
  change_action text;
  change_set jsonb;
  owning_product uuid;
  previous_status text;
  next_status text;
  actor text;
begin
  entity := case tg_table_name
    when 'products' then 'product'
    when 'product_variants' then 'variant'
    when 'product_images' then 'image'
    else 'price' end;
  if tg_op = 'INSERT' then
    change_action := 'created';
    change_set := (select coalesce(jsonb_object_agg(key, jsonb_build_object('from', null, 'to', value)), '{}'::jsonb)
                   from jsonb_each(to_jsonb(new)) where key not in ('id', 'created_at', 'updated_at', 'published_at'));
    next_status := new.status;
  elsif tg_op = 'DELETE' then
    change_action := 'deleted';
    change_set := '{}'::jsonb;
    previous_status := old.status;
  else
    change_set := retail.audit_changes(to_jsonb(old), to_jsonb(new));
    if change_set = '{}'::jsonb then return null; end if;
    previous_status := old.status;
    next_status := new.status;
    change_action := case
      when old.status is distinct from new.status and new.status = 'published' then 'published'
      when old.status is distinct from new.status and new.status = 'archived' then 'archived'
      when old.status is distinct from new.status and new.status = 'removed' then 'removed'
      else 'updated'
    end;
  end if;

  if entity = 'product' then
    owning_product := coalesce(new.id, old.id);
  elsif entity in ('variant', 'image') then
    owning_product := coalesce(new.product_id, old.product_id);
  else
    select variant.product_id into owning_product
      from retail.product_variants variant where variant.id = coalesce(new.variant_id, old.variant_id);
  end if;

  actor := nullif(current_setting('cineverse.actor_id', true), '');
  insert into retail.staff_audit_log
    (entity_type, entity_id, product_id, action, from_status, to_status, changes,
     actor_id, permission_name, reason_code, request_id)
  values (
    entity,
    coalesce(new.id, old.id),
    owning_product,
    change_action,
    previous_status,
    next_status,
    change_set,
    case when actor is null then null else actor::uuid end,
    nullif(current_setting('cineverse.permission', true), ''),
    nullif(current_setting('cineverse.reason_code', true), ''),
    nullif(current_setting('cineverse.request_id', true), '')::uuid
  );
  return null;
end;
$$;

create trigger products_staff_audit after insert or update or delete on retail.products
  for each row execute function retail.audit_staff_change();
create trigger product_variants_staff_audit after insert or update or delete on retail.product_variants
  for each row execute function retail.audit_staff_change();
create trigger product_prices_staff_audit after insert or update or delete on retail.product_prices
  for each row execute function retail.audit_staff_change();
create trigger product_images_staff_audit after insert or update or delete on retail.product_images
  for each row execute function retail.audit_staff_change();

-- ---------------------------------------------------------------- owner commands

-- Atomic signed stock adjustment: locks the inventory row, protects reserved stock (only the
-- available bucket moves), rejects negative stock, and appends one ledger movement.
create function retail.apply_staff_inventory_adjustment(
  p_variant_id uuid,
  p_delta integer,
  p_reason_code text,
  p_note text,
  p_expected_available integer,
  p_idempotency_key_hash text
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, retail
as $$
declare
  actor uuid;
  request uuid;
  current_row retail.inventory%rowtype;
  movement uuid;
begin
  if current_setting('cineverse.permission', true) is distinct from 'retail.inventory.adjust' then
    raise exception 'Stock adjustment requires permission retail.inventory.adjust' using errcode = 'RT403';
  end if;
  actor := nullif(current_setting('cineverse.actor_id', true), '')::uuid;
  request := nullif(current_setting('cineverse.request_id', true), '')::uuid;
  if actor is null or request is null then
    raise exception 'Stock adjustment requires a verified staff context' using errcode = 'RT403';
  end if;
  if p_delta is null or p_delta = 0 then
    raise exception 'Stock adjustment requires a non-zero delta' using errcode = 'RT400';
  end if;

  select * into current_row from retail.inventory where variant_id = p_variant_id for update;
  if not found then
    raise exception 'Inventory record is missing' using errcode = 'RT404';
  end if;
  if p_expected_available is not null and p_expected_available <> current_row.available_quantity then
    raise exception 'Available stock changed since it was read' using errcode = 'RT409';
  end if;
  if current_row.available_quantity + p_delta < 0 then
    raise exception 'Stock adjustment would make available stock negative' using errcode = 'RT422';
  end if;

  update retail.inventory
     set available_quantity = available_quantity + p_delta, updated_at = clock_timestamp()
   where variant_id = p_variant_id;

  insert into retail.inventory_movements
    (variant_id, delta, available_before, available_after, reserved_quantity, reason_code, note,
     actor_id, request_id, idempotency_key_hash)
  values
    (p_variant_id, p_delta, current_row.available_quantity, current_row.available_quantity + p_delta,
     current_row.reserved_quantity, p_reason_code, nullif(btrim(p_note), ''), actor, request,
     p_idempotency_key_hash)
  returning id into movement;
  return movement;
end;
$$;

-- Removes an unreferenced draft product (with its variants, draft prices, and empty
-- inventory rows). Anything referenced by carts, orders, or stock movements is retained.
create function retail.delete_staff_draft_product(p_product_id uuid, p_expected_updated_at timestamptz)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, retail
as $$
declare
  product_row retail.products%rowtype;
begin
  if current_setting('cineverse.permission', true) is distinct from 'retail.products.edit' then
    raise exception 'Draft deletion requires permission retail.products.edit' using errcode = 'RT403';
  end if;
  select * into product_row from retail.products where id = p_product_id for update;
  if not found then return false; end if;
  if product_row.status <> 'draft' then
    raise exception 'Only draft products can be deleted' using errcode = 'RT409';
  end if;
  if product_row.updated_at <> p_expected_updated_at then
    raise exception 'The draft changed since it was read' using errcode = 'RT409';
  end if;
  if product_row.published_at is not null or exists (
      select 1 from retail.product_variants variant
      where variant.product_id = p_product_id and (
        exists (select 1 from retail.order_lines line where line.variant_id = variant.id) or
        exists (select 1 from retail.cart_items item where item.variant_id = variant.id) or
        exists (select 1 from retail.inventory_movements movement where movement.variant_id = variant.id) or
        exists (select 1 from retail.product_prices price
                where price.variant_id = variant.id and (price.status = 'published' or price.published_at is not null)) or
        exists (select 1 from retail.inventory stock where stock.variant_id = variant.id and
                (stock.available_quantity <> 0 or stock.reserved_quantity <> 0 or stock.sold_quantity <> 0))
      )) then
    raise exception 'This draft is referenced and must be archived instead' using errcode = 'RT409';
  end if;

  perform set_config('cineverse.retail_draft_delete', 'on', true);
  delete from retail.product_images where product_id = p_product_id;
  delete from retail.product_prices where variant_id in
    (select id from retail.product_variants where product_id = p_product_id);
  delete from retail.inventory where variant_id in
    (select id from retail.product_variants where product_id = p_product_id);
  delete from retail.product_variants where product_id = p_product_id;
  delete from retail.products where id = p_product_id;
  perform set_config('cineverse.retail_draft_delete', 'off', true);
  return true;
end;
$$;

-- ---------------------------------------------------------------- RLS + grants

alter table retail.staff_audit_log enable row level security;
alter table retail.staff_idempotency enable row level security;
alter table retail.inventory_movements enable row level security;
alter table retail.product_images enable row level security;
create policy retail_runtime_product_images on retail.product_images
  for select to cineverse_retail_runtime using (true);
create policy retail_runtime_product_images_insert on retail.product_images
  for insert to cineverse_retail_runtime with check (status = 'active');
create policy retail_runtime_product_images_update on retail.product_images
  for update to cineverse_retail_runtime using (true) with check (true);
create policy retail_runtime_staff_audit on retail.staff_audit_log
  for select to cineverse_retail_runtime using (true);
create policy retail_runtime_staff_idempotency on retail.staff_idempotency
  for select to cineverse_retail_runtime using (true);
create policy retail_runtime_staff_idempotency_insert on retail.staff_idempotency
  for insert to cineverse_retail_runtime with check (true);
create policy retail_runtime_inventory_movements on retail.inventory_movements
  for select to cineverse_retail_runtime using (true);

create policy retail_runtime_products_insert on retail.products
  for insert to cineverse_retail_runtime with check (status = 'draft');
create policy retail_runtime_products_update on retail.products
  for update to cineverse_retail_runtime using (true) with check (true);
create policy retail_runtime_variants_insert on retail.product_variants
  for insert to cineverse_retail_runtime with check (true);
create policy retail_runtime_variants_update on retail.product_variants
  for update to cineverse_retail_runtime using (true) with check (true);
create policy retail_runtime_prices_insert on retail.product_prices
  for insert to cineverse_retail_runtime with check (true);
create policy retail_runtime_prices_update on retail.product_prices
  for update to cineverse_retail_runtime using (true) with check (true);

revoke all on retail.staff_audit_log, retail.staff_idempotency, retail.inventory_movements,
  retail.product_images from public;
revoke insert, update, delete, truncate, references, trigger
  on retail.staff_audit_log, retail.staff_idempotency, retail.inventory_movements, retail.product_images
  from cineverse_retail_runtime;
grant select on retail.product_images to cineverse_retail_runtime;
grant insert (id, product_id, storage_path, content_type, byte_size, sha256, alt_text, position,
  rights_owner, rights_reference)
  on retail.product_images to cineverse_retail_runtime;
grant update (alt_text, position, rights_owner, rights_reference, status, updated_at, removed_at)
  on retail.product_images to cineverse_retail_runtime;
grant select on retail.staff_audit_log, retail.inventory_movements to cineverse_retail_runtime;
grant select, insert on retail.staff_idempotency to cineverse_retail_runtime;

grant insert (slug, title, description, category, source_owner, source_reference)
  on retail.products to cineverse_retail_runtime;
grant update (slug, title, description, category, source_owner, source_reference, status, updated_at,
  image_path, rights_owner, rights_reference)
  on retail.products to cineverse_retail_runtime;
grant insert (product_id, sku, label) on retail.product_variants to cineverse_retail_runtime;
grant update (sku, label, status) on retail.product_variants to cineverse_retail_runtime;
grant insert (variant_id, version, currency, amount, valid_from, valid_until, source_owner,
  source_reference, status)
  on retail.product_prices to cineverse_retail_runtime;
grant update (status, valid_from, valid_until) on retail.product_prices to cineverse_retail_runtime;
grant insert (variant_id, source_owner, source_reference) on retail.inventory to cineverse_retail_runtime;

revoke all on function retail.reject_append_only_mutation() from public;
revoke all on function retail.audit_changes(jsonb, jsonb) from public;
revoke all on function retail.audit_staff_change() from public;
revoke all on function retail.protect_product_image() from public;
revoke all on function retail.apply_staff_inventory_adjustment(uuid, integer, text, text, integer, text) from public;
revoke all on function retail.delete_staff_draft_product(uuid, timestamptz) from public;
grant execute on function retail.apply_staff_inventory_adjustment(uuid, integer, text, text, integer, text)
  to cineverse_retail_runtime;
grant execute on function retail.delete_staff_draft_product(uuid, timestamptz) to cineverse_retail_runtime;

reset role;

commit;
