-- Confirmed ticket orders earn Stars. Booking queues one 'stars.earn' event per order and
-- Identity credits the ledger once per order.
begin;
set local role cineverse_booking_owner;
alter table booking.hold_events_outbox
  drop constraint booking_events_event_type_check;
alter table booking.hold_events_outbox
  add constraint booking_events_event_type_check
  check (event_type in (
    'seat_hold.created', 'seat_hold.released', 'seat_hold.expired',
    'order.created', 'order.cancelled', 'order.expired',
    'order.confirmed', 'order.reconciliation',
    'promotion.reserved', 'promotion.captured', 'promotion.released',
    'stars.reserve', 'stars.capture', 'stars.release', 'stars.earn'
  ));
create unique index booking_outbox_stars_earn_order_idx
  on booking.hold_events_outbox ((payload->>'orderId')) where event_type = 'stars.earn';

-- Orders confirmed before earning existed: 5% of the amount paid, at 1,000 VND per Star.
insert into booking.hold_events_outbox (aggregate_id, event_type, payload)
select hold_id, 'stars.earn', jsonb_build_object(
  'orderId', id, 'userId', owner_id, 'points', least(total_amount * 5 / 100 / 1000, 1000000))
from booking.orders
where status in ('paid', 'confirmed') and currency = 'VND' and total_amount * 5 / 100 / 1000 >= 1;
commit;
