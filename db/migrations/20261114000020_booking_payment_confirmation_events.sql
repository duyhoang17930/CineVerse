-- VNPay integration: Booking records an outbox event when a verified payment confirms an order,
-- or when a payment arrives too late and the order is moved to reconciliation.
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
    'stars.reserve', 'stars.capture', 'stars.release'
  ));
commit;
