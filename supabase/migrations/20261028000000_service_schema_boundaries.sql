begin;

-- One hosted project is used for development integration only. Production data
-- owners remain separate projects as recorded in plans/backend_decisions.md.
do $$
declare
  service_name text;
  owner_role text;
  runtime_role text;
begin
  foreach service_name in array array[
    'identity',
    'catalog',
    'cinema',
    'booking',
    'payments',
    'retail',
    'support'
  ] loop
    owner_role := 'cineverse_' || service_name || '_owner';
    runtime_role := 'cineverse_' || service_name || '_runtime';

    if not exists (select 1 from pg_catalog.pg_roles where rolname = owner_role) then
      execute format('create role %I nologin noinherit nobypassrls', owner_role);
    end if;
    execute format('alter role %I nologin noinherit nobypassrls', owner_role);
    execute format('grant %I to postgres', owner_role);

    if not exists (select 1 from pg_catalog.pg_roles where rolname = runtime_role) then
      execute format('create role %I nologin noinherit nobypassrls', runtime_role);
    end if;
    execute format('alter role %I nologin noinherit nobypassrls', runtime_role);

    execute format('create schema if not exists %I authorization %I', service_name, owner_role);
    execute format('alter schema %I owner to %I', service_name, owner_role);
    execute format('revoke all on schema %I from public', service_name);
    execute format('grant usage on schema %I to %I', service_name, runtime_role);

    -- Supabase's shared API roles and service_role must not reach business schemas.
    if exists (select 1 from pg_catalog.pg_roles where rolname = 'anon') then
      execute format('revoke all on schema %I from anon', service_name);
    end if;
    if exists (select 1 from pg_catalog.pg_roles where rolname = 'authenticated') then
      execute format('revoke all on schema %I from authenticated', service_name);
    end if;
    if exists (select 1 from pg_catalog.pg_roles where rolname = 'service_role') then
      execute format('revoke all on schema %I from service_role', service_name);
    end if;

    -- Each service migration must SET ROLE to its owner role. New objects are
    -- granted only to the matching runtime role; user-scoped tables still need
    -- explicit RLS policies.
    execute format(
      'alter default privileges for role %I in schema %I grant select, insert, update, delete on tables to %I',
      owner_role,
      service_name,
      runtime_role
    );
    execute format(
      'alter default privileges for role %I in schema %I grant usage, select on sequences to %I',
      owner_role,
      service_name,
      runtime_role
    );
    execute format(
      'alter default privileges for role %I revoke execute on functions from public',
      owner_role
    );
  end loop;
end;
$$;

-- Public reads are appropriate for published artwork. Upload and replacement
-- remain server/admin operations; no browser write policy is created here.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('catalog-public', 'catalog-public', true, 15728640, array['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('cinema-public', 'cinema-public', true, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('retail-public', 'retail-public', true, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
on conflict (id) do nothing;

do $$
begin
  if exists (
    with expected_buckets (id, max_bytes, mime_types) as (
      values
        ('catalog-public', 15728640, array['image/jpeg', 'image/png', 'image/webp', 'image/avif']::text[]),
        ('cinema-public', 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/avif']::text[]),
        ('retail-public', 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/avif']::text[])
    )
    select 1
    from expected_buckets
    left join storage.buckets using (id)
    where storage.buckets.id is null
      or storage.buckets.public is distinct from true
      or storage.buckets.file_size_limit is distinct from expected_buckets.max_bytes
      or storage.buckets.allowed_mime_types is distinct from expected_buckets.mime_types
  ) then
    raise exception 'A CineVerse public media bucket has unexpected settings';
  end if;
end;
$$;

commit;
