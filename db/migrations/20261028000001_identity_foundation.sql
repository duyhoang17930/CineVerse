begin;

set local role cineverse_identity_owner;

create table identity.users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(btrim(email)) and char_length(email) <= 254),
  password_hash text not null,
  email_verified boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table identity.auth_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references identity.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz
);

create index auth_sessions_user_active_idx
  on identity.auth_sessions (user_id, expires_at desc) where revoked_at is null;

create table identity.auth_tokens (
  token_hash char(64) primary key,
  user_id uuid not null references identity.users (id) on delete cascade,
  token_type text not null check (token_type in ('signup', 'email', 'recovery')),
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);

create table identity.profiles (
  id uuid primary key references identity.users (id) on delete cascade,
  display_name text check (display_name is null or char_length(display_name) between 1 and 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table identity.membership_accounts (
  user_id uuid primary key references identity.users (id) on delete cascade,
  status text not null default 'active' check (status in ('active', 'suspended')),
  joined_at timestamptz not null default now()
);

create table identity.user_roles (
  user_id uuid not null references identity.users (id) on delete cascade,
  role_name text not null check (
    role_name in (
      'customer',
      'support_agent',
      'content_editor',
      'venue_operator',
      'finance_operator',
      'platform_admin'
    )
  ),
  assigned_at timestamptz not null default now(),
  assigned_by uuid references identity.users (id) on delete set null,
  primary key (user_id, role_name)
);

create table identity.consent_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references identity.users (id) on delete cascade,
  purpose text not null check (char_length(purpose) between 1 and 80),
  policy_version text not null check (char_length(policy_version) between 1 and 80),
  accepted boolean not null,
  idempotency_key uuid not null,
  decided_at timestamptz not null default now(),
  unique (user_id, idempotency_key)
);

create table identity.stars_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references identity.users (id) on delete restrict,
  entry_type text not null check (entry_type in ('earn', 'reserve', 'capture', 'release', 'adjustment')),
  points_delta integer not null check (points_delta <> 0),
  operation_id uuid not null,
  reason_code text not null check (char_length(reason_code) between 1 and 80),
  created_at timestamptz not null default now(),
  unique (user_id, operation_id, entry_type)
);

create function identity.reject_stars_ledger_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception 'Stars ledger entries are append-only';
end;
$$;

create trigger stars_ledger_is_append_only
before update or delete on identity.stars_ledger
for each row execute function identity.reject_stars_ledger_mutation();

alter table identity.profiles enable row level security;
alter table identity.users enable row level security;
alter table identity.auth_sessions enable row level security;
alter table identity.auth_tokens enable row level security;
alter table identity.membership_accounts enable row level security;
alter table identity.user_roles enable row level security;
alter table identity.consent_events enable row level security;
alter table identity.stars_ledger enable row level security;

create policy identity_runtime_profiles
on identity.profiles for all to cineverse_identity_runtime
using (true) with check (true);

create policy identity_runtime_users
on identity.users for all to cineverse_identity_runtime
using (true) with check (true);

create policy identity_runtime_auth_sessions
on identity.auth_sessions for all to cineverse_identity_runtime
using (true) with check (true);

create policy identity_runtime_auth_tokens
on identity.auth_tokens for all to cineverse_identity_runtime
using (true) with check (true);

create policy identity_runtime_membership_accounts
on identity.membership_accounts for all to cineverse_identity_runtime
using (true) with check (true);

create policy identity_runtime_user_roles
on identity.user_roles for all to cineverse_identity_runtime
using (true) with check (true);

create policy identity_runtime_consent_events
on identity.consent_events for all to cineverse_identity_runtime
using (true) with check (true);

create policy identity_runtime_stars_ledger
on identity.stars_ledger for all to cineverse_identity_runtime
using (true) with check (true);

revoke update, delete on identity.stars_ledger from cineverse_identity_runtime;
grant select, insert on identity.stars_ledger to cineverse_identity_runtime;
grant select, insert, update on identity.users to cineverse_identity_runtime;
grant select, insert, update on identity.auth_sessions to cineverse_identity_runtime;
grant select, insert, update, delete on identity.auth_tokens to cineverse_identity_runtime;
revoke update, delete on identity.consent_events from cineverse_identity_runtime;
grant select, insert on identity.consent_events to cineverse_identity_runtime;

reset role;
commit;
