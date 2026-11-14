-- Demo stock for local testing. The source (Galaxy CineTag) does not publish stock, so every
-- variant that has never held stock receives a random restock of 20-200 units. Each change goes
-- through retail.apply_staff_inventory_adjustment, so it is recorded in the inventory ledger as a
-- 'restock' by a fixed "demo data" actor and can be audited or corrected from the admin console.
do $$
declare
  variant record;
begin
  perform set_config('cineverse.permission', 'retail.inventory.adjust', true);
  perform set_config('cineverse.actor_id', '00000000-0000-4000-8000-00000000d0d0', true);
  perform set_config('cineverse.request_id', gen_random_uuid()::text, true);
  for variant in
    select inventory.variant_id
    from retail.inventory inventory
    where inventory.available_quantity = 0
      and inventory.reserved_quantity = 0
      and inventory.sold_quantity = 0
    order by inventory.variant_id
  loop
    perform retail.apply_staff_inventory_adjustment(
      variant.variant_id,
      20 + floor(random() * 181)::integer,
      'restock',
      'Demo stock for local testing (random quantity)',
      0,
      encode(sha256(convert_to('cineverse-demo-stock:' || variant.variant_id, 'UTF8')), 'hex')
    );
  end loop;
end
$$;
