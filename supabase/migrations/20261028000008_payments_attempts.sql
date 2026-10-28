begin;
set local role cineverse_payments_owner;

create table payments.payment_attempts (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null,
  owner_id uuid not null,
  attempt_number integer not null check (attempt_number > 0),
  amount bigint not null check (amount > 0),
  currency char(3) not null check (currency ~ '^[A-Z]{3}$'),
  provider_name text,
  provider_reference text,
  status text not null default 'provider_unconfigured' check (status in (
    'provider_unconfigured', 'pending', 'succeeded', 'failed', 'cancelled',
    'late_success', 'refund_pending', 'refunded', 'reconciliation_required'
  )),
  idempotency_key_hash char(64) not null check (idempotency_key_hash ~ '^[a-f0-9]{64}$'),
  request_fingerprint char(64) not null check (request_fingerprint ~ '^[a-f0-9]{64}$'),
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, idempotency_key_hash),
  unique (order_id, attempt_number)
);
create index payment_attempts_order_idx
  on payments.payment_attempts (order_id, created_at desc);
create unique index payment_attempts_one_pending_idx
  on payments.payment_attempts (order_id)
  where status = 'pending';

create function payments.validate_payment_attempt_transition()
returns trigger
language plpgsql
set search_path = pg_catalog, payments
as $$
begin
  if tg_op = 'DELETE' then raise exception 'Payment attempt history must be retained'; end if;
  if (to_jsonb(old) - 'status' - 'provider_name' - 'provider_reference' - 'expires_at' - 'updated_at') is distinct from
     (to_jsonb(new) - 'status' - 'provider_name' - 'provider_reference' - 'expires_at' - 'updated_at') then
    raise exception 'Payment order, amount and idempotency snapshot are immutable';
  end if;
  if old.status = 'provider_unconfigured' and new.status not in ('provider_unconfigured', 'pending') then
    raise exception 'Invalid payment attempt transition';
  end if;
  if old.status = 'pending' and new.status not in (
    'pending', 'succeeded', 'failed', 'cancelled', 'late_success', 'refund_pending',
    'refunded', 'reconciliation_required'
  ) then raise exception 'Invalid payment attempt transition'; end if;
  if old.status in ('failed', 'cancelled') and new.status not in (
    'failed', 'cancelled', 'late_success', 'reconciliation_required'
  ) then raise exception 'Invalid payment attempt transition'; end if;
  if old.status = 'succeeded' and new.status not in (
    'succeeded', 'refund_pending', 'refunded', 'reconciliation_required'
  ) then raise exception 'Invalid payment attempt transition'; end if;
  if old.status = 'late_success' and new.status not in (
    'late_success', 'refund_pending', 'refunded', 'reconciliation_required'
  ) then raise exception 'Invalid payment attempt transition'; end if;
  if old.status = 'refund_pending' and new.status not in (
    'refund_pending', 'refunded', 'reconciliation_required'
  ) then raise exception 'Invalid payment attempt transition'; end if;
  if old.status = 'reconciliation_required' and new.status not in (
    'reconciliation_required', 'succeeded', 'failed', 'cancelled', 'late_success',
    'refund_pending', 'refunded'
  ) then raise exception 'Invalid payment attempt transition'; end if;
  if old.status = 'refunded' and new.status <> 'refunded' then
    raise exception 'Refunded payment attempts are terminal';
  end if;
  return new;
end;
$$;
create trigger payment_attempts_guard_update
  before update or delete on payments.payment_attempts
  for each row execute function payments.validate_payment_attempt_transition();

create table payments.provider_events (
  id uuid primary key default gen_random_uuid(),
  provider_name text not null check (char_length(provider_name) between 1 and 80),
  provider_event_id text not null check (char_length(provider_event_id) between 1 and 200),
  payload_hash char(64) not null check (payload_hash ~ '^[a-f0-9]{64}$'),
  payment_attempt_id uuid references payments.payment_attempts (id) on delete restrict,
  state text not null default 'received' check (state in ('received', 'processed', 'rejected')),
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  unique (provider_name, provider_event_id)
);
create index provider_events_pending_idx
  on payments.provider_events (received_at)
  where state = 'received';

alter table payments.payment_attempts enable row level security;
alter table payments.provider_events enable row level security;
create policy payments_runtime_attempts
  on payments.payment_attempts for all to cineverse_payments_runtime using (true) with check (true);
create policy payments_runtime_provider_events
  on payments.provider_events for all to cineverse_payments_runtime using (true) with check (true);

revoke all on payments.payment_attempts, payments.provider_events from public;
revoke insert, update, delete, truncate, references, trigger
  on payments.payment_attempts, payments.provider_events from cineverse_payments_runtime;
grant select, insert on payments.payment_attempts to cineverse_payments_runtime;
grant update (status, provider_name, provider_reference, expires_at, updated_at)
  on payments.payment_attempts to cineverse_payments_runtime;
grant select, insert on payments.provider_events to cineverse_payments_runtime;
grant update (payment_attempt_id, state, processed_at) on payments.provider_events to cineverse_payments_runtime;
revoke all on all sequences in schema payments from public, cineverse_payments_runtime;
revoke all on function payments.validate_payment_attempt_transition() from public;

commit;
