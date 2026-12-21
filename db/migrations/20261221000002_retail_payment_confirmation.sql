-- VNPay for CineTag orders: Retail records an outbox event when a verified payment marks an order
-- paid, or when a payment arrives after the order was closed and it is moved to reconciliation.
begin;
set local role cineverse_retail_owner;

alter table retail.outbox
  drop constraint outbox_event_type_check;
alter table retail.outbox
  add constraint outbox_event_type_check
  check (event_type in (
    'retail.order.created', 'retail.order.cancelled', 'retail.order.expired',
    'retail.order.paid', 'retail.order.reconciliation'
  ));

-- Same rules as before, except that a cancelled or expired order whose payment arrives late may
-- move to reconciliation (its stock was already released) so staff can refund it.
create or replace function retail.validate_order_transition()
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
  if old.status in ('cancelled', 'expired') and new.status not in (old.status, 'reconciliation') then
    raise exception 'Invalid retail order transition';
  end if;
  if old.status in ('fulfilled', 'refunded') and new.status <> old.status then
    raise exception 'Terminal retail order state cannot change';
  end if;
  return new;
end;
$$;

commit;
