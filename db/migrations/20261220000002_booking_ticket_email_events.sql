-- A confirmed order queues one 'order.email' event, which the ticket email worker delivers.
-- Orders confirmed earlier are not emailed.
begin;
set local role cineverse_booking_owner;
alter table booking.hold_events_outbox
  drop constraint booking_events_event_type_check;
alter table booking.hold_events_outbox
  add constraint booking_events_event_type_check
  check (event_type in (
    'seat_hold.created', 'seat_hold.released', 'seat_hold.expired',
    'order.created', 'order.cancelled', 'order.expired',
    'order.confirmed', 'order.reconciliation', 'order.email',
    'promotion.reserved', 'promotion.captured', 'promotion.released',
    'stars.reserve', 'stars.capture', 'stars.release', 'stars.earn'
  ));
create unique index booking_outbox_ticket_email_order_idx
  on booking.hold_events_outbox ((payload->>'orderId')) where event_type = 'order.email';
commit;
