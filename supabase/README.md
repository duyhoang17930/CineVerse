# Hosted Supabase development

The repository uses one hosted Supabase project named `cineverse-dev` for development integration. The migration creates one Postgres schema and one non-login runtime role for each service. It keeps those schemas out of the Supabase Data API; only the public gateway will be exposed to the browser. Production remains a separate project per data owner until platform and finance approve that topology.

## Provision and link

1. In the Supabase dashboard, create a **development** project named `cineverse-dev`. Do not link a production project to this repository. Choose a region and database version, then record the project reference locally.
2. Install dependencies with `npm install`, then authenticate the pinned CLI with `npx supabase login`.
3. In PowerShell, set the project reference for this terminal and link it:

   ```powershell
   $env:SUPABASE_DEV_PROJECT_REF = "your-cineverse-dev-project-ref"
   npm run supabase:link:dev
   ```

   The CLI prompts for the database password. Do not commit it or paste it into chat. The link state is ignored by Git under `supabase/.temp`.

4. Review pending migrations against the linked project:

   ```powershell
   npm run supabase:db:dry-run
   ```

5. After confirming the linked project is `cineverse-dev`, apply the migration:

   ```powershell
   npm run supabase:db:push:dev
   ```

The repository scripts verify that the configured reference resolves to a project named `cineverse-dev` and matches the local link before showing or applying migrations. The dashboard project has not been created or modified by this repository.

After a migration changes a service schema, regenerate its types with `npm run supabase:db:types -- identity` (replace `identity` with the service name) and commit the generated file with that service phase.

## Frontend reference data

The SQL file supabase/seeds/cineverse_ui_reference_seed.sql is generated from the movie, cinema, shop, and booking fixtures in src/fixtures. Regenerate it after changing those fixtures with:

    npm run supabase:seed:generate

Local supabase db reset applies the seed after migrations. To seed the hosted development project, set SUPABASE_DEV_PROJECT_REF, link it, apply migrations with npm run supabase:db:push:dev, then run:

    npm run supabase:db:seed:dev

The hosted seed command checks that the linked project is named cineverse-dev. The seed publishes movie metadata, the three cinemas that have complete addresses in the UI fixture, reference shop prices with zero stock, and captured concession prices. It omits artwork until private Storage files and rights are approved. The captured schedules are from 27 October 2026, so no active sessions or ticket prices are created from them. Treat every seeded price as development reference data, not approved live pricing. Do not apply this seed to production.

## Service access

The migration creates `cineverse_<service>_owner` and `cineverse_<service>_runtime` roles as `NOLOGIN` roles. The owner role owns one schema and is granted to the project `postgres` migration role so migrations can `SET LOCAL ROLE` and configure default privileges; the runtime role receives only that schema's table and sequence privileges. These are not service credentials. Each service migration must run inside a transaction and set only its own owner role before creating objects. Provision a separate login/secret for each service in the approved secret manager, then grant that login membership in exactly one matching runtime role. Never give backend services the shared `service_role` key for business-table access; it bypasses RLS and is project-wide. Keep database URLs and Auth admin credentials out of source control and the browser bundle.

New functions created by a service owner role are not executable by `PUBLIC` by default. New tables and sequences created by the matching owner role receive grants for that service's runtime role. User-scoped tables still require explicit RLS policies in their service migration. Do not add cross-schema foreign keys or joins.

The foundation creates the `catalog-public`, `cinema-public` and `retail-public` buckets, but P4/P5 store catalog and venue source artwork in `catalog-private` and `cinema-private`. Their Storage policies sign short-lived URLs only while the matching rights record is active. Retail uploads remain gated on their data owner. No bucket accepts browser uploads; upload and replacement must go through a trusted backend/admin flow.

## Local Supabase

Local Supabase startup requires Docker. This workstation's Docker daemon is unavailable, so the supported workflow for now is the hosted development project and remote migration commands above. If local startup is enabled later, set `db.major_version` in `config.toml` to match the linked development database before running `npx supabase start`.
