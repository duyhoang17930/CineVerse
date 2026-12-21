-- Payment attempts can belong to a ticket order (Booking) or a CineTag shop order (Retail).
-- Existing attempts are all ticket orders. The attempt guard trigger keeps this column immutable.
begin;
set local role cineverse_payments_owner;
alter table payments.payment_attempts
  add column order_type text not null default 'booking'
  check (order_type in ('booking', 'retail'));
commit;
