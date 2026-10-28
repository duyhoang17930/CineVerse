begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'retail-private',
  'retail-private',
  false,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
on conflict (id) do nothing;

do $$
begin
  if not exists (
    select 1 from storage.buckets where id = 'retail-private' and name = 'retail-private'
      and public is false and file_size_limit = 10485760
      and allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/avif']::text[]
  ) then
    raise exception 'The retail-private bucket must remain private with approved image limits';
  end if;
end;
$$;

set local role cineverse_retail_owner;

create table retail.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null check (char_length(title) between 1 and 180),
  description text not null default '' check (char_length(description) <= 4000),
  category text not null check (category ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  image_path text check (image_path is null or
    (char_length(image_path) between 1 and 500 and image_path !~ '(^/|\.\.|[[:cntrl:]])')),
  rights_owner text,
  rights_reference text,
  rights_expires_at timestamptz,
  source_owner text not null check (char_length(source_owner) between 1 and 160),
  source_reference text not null check (char_length(source_reference) between 1 and 1000),
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (rights_expires_at is null or rights_owner is not null),
  check (status <> 'published' or published_at is not null)
);

create function retail.can_read_product_media(object_path text)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, retail
as $$
  select exists (
    select 1 from retail.products product
    where product.status = 'published'
      and product.image_path = object_path
      and product.rights_owner is not null
      and product.rights_reference is not null
      and (product.rights_expires_at is null or product.rights_expires_at > now())
  );
$$;

create table retail.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references retail.products (id) on delete restrict,
  sku text not null unique check (sku ~ '^[A-Za-z0-9._-]{1,80}$'),
  label text not null check (char_length(label) between 1 and 120),
  status text not null default 'active' check (status in ('active', 'archived')),
  created_at timestamptz not null default now(),
  unique (id, product_id)
);
create index product_variants_product_idx on retail.product_variants (product_id, sku);

create table retail.product_prices (
  id uuid primary key default gen_random_uuid(),
  variant_id uuid not null references retail.product_variants (id) on delete restrict,
  version integer not null check (version > 0),
  currency char(3) not null check (currency ~ '^[A-Z]{3}$'),
  amount bigint not null check (amount > 0),
  valid_from timestamptz not null,
  valid_until timestamptz,
  source_owner text not null check (char_length(source_owner) between 1 and 160),
  source_reference text not null check (char_length(source_reference) between 1 and 1000),
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  unique (variant_id, version),
  check (valid_until is null or valid_until > valid_from),
  check (status <> 'published' or published_at is not null)
);
create unique index product_prices_current_idx
  on retail.product_prices (variant_id)
  where status = 'published';

create table retail.inventory (
  variant_id uuid primary key references retail.product_variants (id) on delete restrict,
  available_quantity integer not null default 0 check (available_quantity >= 0),
  reserved_quantity integer not null default 0 check (reserved_quantity >= 0),
  sold_quantity integer not null default 0 check (sold_quantity >= 0),
  source_owner text not null check (char_length(source_owner) between 1 and 160),
  source_reference text not null check (char_length(source_reference) between 1 and 1000),
  updated_at timestamptz not null default now()
);

create table retail.carts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table retail.cart_items (
  cart_id uuid not null references retail.carts (id) on delete restrict,
  variant_id uuid not null references retail.product_variants (id) on delete restrict,
  quantity integer not null check (quantity between 1 and 8),
  updated_at timestamptz not null default now(),
  primary key (cart_id, variant_id)
);

create table retail.orders (
  id uuid primary key default gen_random_uuid(),
  cart_id uuid not null references retail.carts (id) on delete restrict,
  owner_id uuid not null,
  idempotency_key_hash char(64) not null check (idempotency_key_hash ~ '^[a-f0-9]{64}$'),
  request_fingerprint char(64) not null check (request_fingerprint ~ '^[a-f0-9]{64}$'),
  status text not null default 'awaiting_payment' check (status in (
    'awaiting_payment', 'cancelled', 'expired', 'paid', 'fulfilled', 'refund_pending', 'refunded', 'reconciliation'
  )),
  total_amount bigint not null check (total_amount > 0),
  currency char(3) not null check (currency ~ '^[A-Z]{3}$'),
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, idempotency_key_hash)
);
create index orders_expiry_idx on retail.orders (expires_at) where status = 'awaiting_payment';
create index orders_owner_idx on retail.orders (owner_id, created_at desc);

create table retail.order_lines (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references retail.orders (id) on delete restrict,
  variant_id uuid not null references retail.product_variants (id) on delete restrict,
  sku text not null,
  product_slug text not null,
  product_title text not null,
  variant_label text not null,
  price_id uuid not null references retail.product_prices (id) on delete restrict,
  price_version integer not null,
  quantity integer not null check (quantity between 1 and 8),
  unit_amount bigint not null check (unit_amount > 0),
  total_amount bigint not null check (total_amount > 0),
  currency char(3) not null check (currency ~ '^[A-Z]{3}$'),
  created_at timestamptz not null default now()
);
create index order_lines_order_idx on retail.order_lines (order_id, id);

create table retail.outbox (
  id bigint generated always as identity primary key,
  aggregate_id uuid not null,
  event_type text not null check (event_type in ('retail.order.created', 'retail.order.cancelled', 'retail.order.expired')),
  payload jsonb not null,
  attempts integer not null default 0 check (attempts >= 0),
  next_attempt_at timestamptz not null default now(),
  delivered_at timestamptz,
  created_at timestamptz not null default now()
);
create index outbox_pending_idx on retail.outbox (next_attempt_at, id) where delivered_at is null;

create function retail.protect_published_product()
returns trigger
language plpgsql
set search_path = pg_catalog, retail
as $$
begin
  if tg_op = 'DELETE' then raise exception 'Product history must be retained'; end if;
  if old.status = 'published' and
     (new.status not in ('published', 'archived') or
      (to_jsonb(old) - 'status' - 'updated_at') is distinct from
      (to_jsonb(new) - 'status' - 'updated_at')) then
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

create function retail.validate_product_publication()
returns trigger
language plpgsql
set search_path = pg_catalog, retail
as $$
begin
  if new.status = 'published' then
    new.published_at := coalesce(new.published_at, clock_timestamp());
    if new.image_path is not null and
       (new.rights_owner is null or new.rights_reference is null or
        (new.rights_expires_at is not null and new.rights_expires_at <= clock_timestamp())) then
      raise exception 'Published product image requires current rights attribution';
    end if;
  end if;
  return new;
end;
$$;

create function retail.protect_product_variant()
returns trigger
language plpgsql
set search_path = pg_catalog, retail
as $$
declare
  product_status text;
begin
  if tg_op = 'DELETE' then raise exception 'Product variant history must be retained'; end if;
  select status into product_status from retail.products where id = coalesce(new.product_id, old.product_id);
  if tg_op = 'INSERT' then
    if product_status <> 'draft' then raise exception 'Variants can only be added to draft products'; end if;
  elsif product_status <> 'draft' and
        (new.status <> 'archived' or
         (to_jsonb(old) - 'status') is distinct from (to_jsonb(new) - 'status')) then
    raise exception 'Published product variants are immutable';
  end if;
  return new;
end;
$$;

create function retail.protect_product_price()
returns trigger
language plpgsql
set search_path = pg_catalog, retail
as $$
begin
  if tg_op = 'DELETE' then raise exception 'Product price history must be retained'; end if;
  if old.status = 'published' and
     (new.status not in ('published', 'archived') or
      (to_jsonb(old) - 'status') is distinct from (to_jsonb(new) - 'status')) then
    raise exception 'Published product prices are immutable';
  end if;
  if old.status = 'archived' and
     (new.status <> 'archived' or to_jsonb(old) is distinct from to_jsonb(new)) then
    raise exception 'Archived product prices are immutable';
  end if;
  return new;
end;
$$;

create function retail.validate_product_price_publication()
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
    if product_is_published is distinct from true then
      raise exception 'A product price requires a published product and active variant';
    end if;
  end if;
  return new;
end;
$$;

create function retail.validate_order_transition()
returns trigger
language plpgsql
set search_path = pg_catalog, retail
as $$
begin
  if tg_op = 'DELETE' then raise exception 'Retail order history must be retained'; end if;
  if (to_jsonb(old) - 'status' - 'updated_at') is distinct from
     (to_jsonb(new) - 'status' - 'updated_at') then
    raise exception 'Retail order owner and price snapshot are immutable';
  end if;
  if old.status = 'awaiting_payment' and new.status not in ('cancelled', 'expired', 'paid', 'reconciliation') then
    raise exception 'Invalid retail order transition';
  end if;
  if old.status = 'paid' and new.status not in ('fulfilled', 'refund_pending', 'refunded', 'reconciliation') then
    raise exception 'Invalid retail order transition';
  end if;
  if old.status = 'refund_pending' and new.status not in ('refunded', 'reconciliation') then
    raise exception 'Invalid retail order transition';
  end if;
  if old.status = 'reconciliation' and new.status not in ('paid', 'refunded') then
    raise exception 'Invalid retail order transition';
  end if;
  if old.status in ('cancelled', 'expired', 'fulfilled', 'refunded') and new.status <> old.status then
    raise exception 'Terminal retail order state cannot change';
  end if;
  return new;
end;
$$;

create function retail.reject_order_line_mutation()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  raise exception 'Retail order lines are immutable';
end;
$$;

create trigger products_guard_update before update or delete on retail.products
  for each row execute function retail.protect_published_product();
create trigger products_publication_guard before insert or update on retail.products
  for each row execute function retail.validate_product_publication();
create trigger product_variants_guard before insert or update or delete on retail.product_variants
  for each row execute function retail.protect_product_variant();
create trigger product_prices_guard_update before update or delete on retail.product_prices
  for each row execute function retail.protect_product_price();
create trigger product_prices_publication_guard before insert or update on retail.product_prices
  for each row execute function retail.validate_product_price_publication();
create trigger orders_guard_update before update or delete on retail.orders
  for each row execute function retail.validate_order_transition();
create trigger order_lines_guard_update before update or delete on retail.order_lines
  for each row execute function retail.reject_order_line_mutation();
create trigger order_lines_no_truncate before truncate on retail.order_lines
  for each statement execute function retail.reject_order_line_mutation();

alter table retail.products enable row level security;
alter table retail.product_variants enable row level security;
alter table retail.product_prices enable row level security;
alter table retail.inventory enable row level security;
alter table retail.carts enable row level security;
alter table retail.cart_items enable row level security;
alter table retail.orders enable row level security;
alter table retail.order_lines enable row level security;
alter table retail.outbox enable row level security;
create policy retail_runtime_products on retail.products for select to cineverse_retail_runtime using (true);
create policy retail_runtime_variants on retail.product_variants for select to cineverse_retail_runtime using (true);
create policy retail_runtime_prices on retail.product_prices for select to cineverse_retail_runtime using (true);
create policy retail_runtime_inventory on retail.inventory for all to cineverse_retail_runtime using (true) with check (true);
create policy retail_runtime_carts on retail.carts for all to cineverse_retail_runtime using (true) with check (true);
create policy retail_runtime_cart_items on retail.cart_items for all to cineverse_retail_runtime using (true) with check (true);
create policy retail_runtime_orders on retail.orders for all to cineverse_retail_runtime using (true) with check (true);
create policy retail_runtime_order_lines on retail.order_lines for all to cineverse_retail_runtime using (true) with check (true);
create policy retail_runtime_outbox on retail.outbox for all to cineverse_retail_runtime using (true) with check (true);

revoke all on retail.products, retail.product_variants, retail.product_prices, retail.inventory,
  retail.carts, retail.cart_items, retail.orders, retail.order_lines, retail.outbox from public;
revoke insert, update, delete, truncate, references, trigger
  on retail.products, retail.product_variants, retail.product_prices from cineverse_retail_runtime;
revoke insert, delete, truncate, references, trigger on retail.inventory from cineverse_retail_runtime;
revoke insert, update, delete, truncate, references, trigger on retail.carts from cineverse_retail_runtime;
revoke insert, update, delete, truncate, references, trigger on retail.cart_items from cineverse_retail_runtime;
revoke insert, update, delete, truncate, references, trigger on retail.orders from cineverse_retail_runtime;
revoke insert, update, delete, truncate, references, trigger on retail.order_lines from cineverse_retail_runtime;
revoke insert, update, delete, truncate, references, trigger on retail.outbox from cineverse_retail_runtime;
grant select on retail.products, retail.product_variants, retail.product_prices, retail.inventory to cineverse_retail_runtime;
grant update (available_quantity, reserved_quantity, sold_quantity, updated_at)
  on retail.inventory to cineverse_retail_runtime;
grant select, insert on retail.carts to cineverse_retail_runtime;
grant update (updated_at) on retail.carts to cineverse_retail_runtime;
grant select, insert, update, delete on retail.cart_items to cineverse_retail_runtime;
grant select, insert on retail.orders, retail.order_lines, retail.outbox to cineverse_retail_runtime;
grant update (status, updated_at) on retail.orders to cineverse_retail_runtime;
grant update (attempts, next_attempt_at, delivered_at) on retail.outbox to cineverse_retail_runtime;
revoke all on all sequences in schema retail from public, cineverse_retail_runtime;
revoke all on function retail.protect_published_product() from public;
revoke all on function retail.validate_product_publication() from public;
revoke all on function retail.protect_product_variant() from public;
revoke all on function retail.protect_product_price() from public;
revoke all on function retail.validate_product_price_publication() from public;
revoke all on function retail.validate_order_transition() from public;
revoke all on function retail.reject_order_line_mutation() from public;
revoke all on function retail.can_read_product_media(text) from public;

grant usage on schema retail to anon, authenticated;
grant execute on function retail.can_read_product_media(text) to anon, authenticated;
reset role;
create policy retail_approved_media_select
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'retail-private' and retail.can_read_product_media(name));

commit;
