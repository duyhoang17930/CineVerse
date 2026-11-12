begin;
set local role cineverse_support_owner;

create table support.cases (
  id uuid primary key default gen_random_uuid(),
  email_hash char(64) not null check (email_hash ~ '^[a-f0-9]{64}$'),
  idempotency_key_hash char(64) not null check (idempotency_key_hash ~ '^[a-f0-9]{64}$'),
  request_fingerprint char(64) not null check (request_fingerprint ~ '^[a-f0-9]{64}$'),
  submitter_name text not null check (char_length(submitter_name) between 1 and 100),
  submitter_email text not null check (char_length(submitter_email) between 3 and 254),
  submitter_phone text check (submitter_phone is null or char_length(submitter_phone) between 8 and 20),
  message text not null check (char_length(message) between 10 and 3000),
  status text not null default 'new' check (status in ('new', 'in_progress', 'resolved', 'spam')),
  consent_version text not null check (char_length(consent_version) between 1 and 80),
  consented_at timestamptz not null default now(),
  purge_after timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (email_hash, idempotency_key_hash)
);
create index support_cases_queue_idx on support.cases (status, created_at desc);
create index support_cases_retention_idx on support.cases (purge_after) where status in ('resolved', 'spam');

create table support.submission_windows (
  email_hash char(64) primary key check (email_hash ~ '^[a-f0-9]{64}$'),
  last_submitted_at timestamptz not null
);

create table support.consent_events (
  id bigint generated always as identity primary key,
  case_id uuid not null,
  consent_version text not null check (char_length(consent_version) between 1 and 80),
  request_fingerprint char(64) not null check (request_fingerprint ~ '^[a-f0-9]{64}$'),
  accepted boolean not null check (accepted),
  accepted_at timestamptz not null default now()
);
create index support_consent_case_idx on support.consent_events (case_id, accepted_at);

create table support.case_audit (
  id bigint generated always as identity primary key,
  case_id uuid not null,
  actor_type text not null check (actor_type in ('submitter', 'staff', 'system')),
  actor_id uuid,
  action text not null check (action in ('submitted', 'status_changed', 'note_added', 'retention_purged')),
  previous_status text,
  next_status text,
  created_at timestamptz not null default now()
);
create index support_case_audit_case_idx on support.case_audit (case_id, created_at desc);

create table support.staff_notes (
  id bigint generated always as identity primary key,
  case_id uuid not null references support.cases (id) on delete cascade,
  staff_id uuid not null,
  note text not null check (char_length(note) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index support_staff_notes_case_idx on support.staff_notes (case_id, created_at);

create function support.validate_case_transition()
returns trigger
language plpgsql
set search_path = pg_catalog, support
as $$
begin
  if tg_op = 'DELETE' then
    if old.status not in ('resolved', 'spam') or old.purge_after > clock_timestamp() then
      raise exception 'Only retained terminal support cases may be purged';
    end if;
    return old;
  end if;
  if (to_jsonb(old) - 'status' - 'updated_at') is distinct from
     (to_jsonb(new) - 'status' - 'updated_at') then
    raise exception 'Submitted support content and consent are immutable';
  end if;
  if old.status = 'new' and new.status not in ('new', 'in_progress', 'resolved', 'spam') then
    raise exception 'Invalid support case transition';
  end if;
  if old.status = 'in_progress' and new.status not in ('in_progress', 'resolved', 'spam') then
    raise exception 'Invalid support case transition';
  end if;
  if old.status = 'resolved' and new.status not in ('resolved', 'in_progress') then
    raise exception 'Invalid support case transition';
  end if;
  if old.status = 'spam' and new.status <> 'spam' then
    raise exception 'Spam cases are terminal';
  end if;
  return new;
end;
$$;

create function support.reject_append_only_mutation()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  raise exception 'Support consent, staff note and audit history is append-only';
end;
$$;

create trigger support_cases_guard_update before update or delete on support.cases
  for each row execute function support.validate_case_transition();
create trigger support_consent_append_only before update or delete on support.consent_events
  for each row execute function support.reject_append_only_mutation();
create trigger support_consent_no_truncate before truncate on support.consent_events
  for each statement execute function support.reject_append_only_mutation();
create trigger support_case_audit_append_only before update or delete on support.case_audit
  for each row execute function support.reject_append_only_mutation();
create trigger support_case_audit_no_truncate before truncate on support.case_audit
  for each statement execute function support.reject_append_only_mutation();
create trigger support_staff_notes_append_only before update on support.staff_notes
  for each row execute function support.reject_append_only_mutation();
create trigger support_staff_notes_no_truncate before truncate on support.staff_notes
  for each statement execute function support.reject_append_only_mutation();

alter table support.cases enable row level security;
alter table support.submission_windows enable row level security;
alter table support.consent_events enable row level security;
alter table support.case_audit enable row level security;
alter table support.staff_notes enable row level security;
create policy support_runtime_cases on support.cases for all to cineverse_support_runtime using (true) with check (true);
create policy support_runtime_windows on support.submission_windows for all to cineverse_support_runtime using (true) with check (true);
create policy support_runtime_consent on support.consent_events for all to cineverse_support_runtime using (true) with check (true);
create policy support_runtime_audit on support.case_audit for all to cineverse_support_runtime using (true) with check (true);
create policy support_runtime_staff_notes on support.staff_notes for all to cineverse_support_runtime using (true) with check (true);

revoke all on support.cases, support.submission_windows, support.consent_events,
  support.case_audit, support.staff_notes from public;
revoke insert, update, delete, truncate, references, trigger
  on support.cases, support.submission_windows, support.consent_events,
  support.case_audit, support.staff_notes from cineverse_support_runtime;
grant select, insert on support.cases to cineverse_support_runtime;
grant update (status, updated_at) on support.cases to cineverse_support_runtime;
grant delete on support.cases to cineverse_support_runtime;
grant select, insert, update, delete on support.submission_windows to cineverse_support_runtime;
grant select, insert on support.consent_events, support.case_audit, support.staff_notes to cineverse_support_runtime;
revoke all on all sequences in schema support from public, cineverse_support_runtime;
grant usage on sequence support.consent_events_id_seq, support.case_audit_id_seq, support.staff_notes_id_seq
  to cineverse_support_runtime;
revoke all on function support.validate_case_transition() from public;
revoke all on function support.reject_append_only_mutation() from public;

commit;
