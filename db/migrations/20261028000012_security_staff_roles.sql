begin;

set local role cineverse_identity_owner;

alter table identity.user_roles
  drop constraint user_roles_user_id_fkey;
alter table identity.user_roles
  add constraint user_roles_user_id_fkey
  foreign key (user_id) references identity.users (id) on delete restrict;

drop policy identity_runtime_user_roles on identity.user_roles;
create policy identity_runtime_user_roles_read
  on identity.user_roles for select to cineverse_identity_runtime using (true);
revoke insert, update, delete, truncate, references, trigger
  on identity.user_roles from cineverse_identity_runtime;
grant select on identity.user_roles to cineverse_identity_runtime;

create table identity.user_role_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references identity.users (id) on delete restrict,
  role_name text not null,
  action text not null check (action in ('assigned', 'revoked')),
  actor_id uuid not null references identity.users (id) on delete restrict,
  reason_code text not null check (reason_code ~ '^[A-Za-z0-9._:-]{1,80}$'),
  changed_at timestamptz not null default clock_timestamp()
);

create function identity.audit_user_role_change()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, identity
as $$
declare
  actor_text text := nullif(current_setting('app.cineverse_staff_actor_id', true), '');
  reason text := nullif(current_setting('app.cineverse_staff_reason', true), '');
  actor_user_id uuid;
begin
  if tg_op = 'UPDATE' then
    raise exception 'Staff role rows are immutable; revoke and reassign with an audit reason';
  end if;
  if actor_text is null or reason is null or reason !~ '^[A-Za-z0-9._:-]{1,80}$' then
    raise exception 'Staff role changes require an actor ID and reason code';
  end if;
  actor_user_id := actor_text::uuid;

  if tg_op = 'INSERT' then
    if new.assigned_by is distinct from actor_user_id then
      raise exception 'Staff role assigned_by must match the audited actor';
    end if;
    insert into identity.user_role_events (user_id, role_name, action, actor_id, reason_code)
    values (new.user_id, new.role_name, 'assigned', actor_user_id, reason);
    return new;
  end if;

  insert into identity.user_role_events (user_id, role_name, action, actor_id, reason_code)
  values (old.user_id, old.role_name, 'revoked', actor_user_id, reason);
  return old;
end;
$$;

create trigger user_roles_audit_change
  before insert or update or delete on identity.user_roles
  for each row execute function identity.audit_user_role_change();

create function identity.reject_user_role_event_mutation()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  raise exception 'Staff role audit events are append-only';
end;
$$;

create trigger user_role_events_append_only
  before update or delete on identity.user_role_events
  for each row execute function identity.reject_user_role_event_mutation();

alter table identity.user_role_events enable row level security;
revoke all on identity.user_role_events from public, cineverse_identity_runtime;
revoke all on all sequences in schema identity from cineverse_identity_runtime;
revoke all on function identity.audit_user_role_change() from public;
revoke all on function identity.reject_user_role_event_mutation() from public;

reset role;
commit;
