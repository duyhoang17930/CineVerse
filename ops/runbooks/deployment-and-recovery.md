# Deployment and recovery runbook

## Before a development deployment

1. Create and link the intended Supabase project with the guarded `cineverse-dev` scripts. Confirm its project reference, region, PostgreSQL version, Auth redirect URLs, and backup plan with the platform owner.
2. Provision one database URL per service and distinct random service tokens. Keep `.env` out of Git and outside the frontend build context. Set `TRUST_PROXY_HOPS=0` for direct local access.
3. Apply migrations only after reviewing the generated dry-run. Confirm Identity runtime cannot change roles, each service can access only its schema, and public/Storage APIs cannot read private tables or media.
4. Load synthetic, owner-approved records only. Leave campaign rates, feedback consent, provider secrets and production origins unset until their owners approve them.
5. Start Compose and wait for process health plus Gateway readiness. Gateway readiness requires Identity, Catalog, Cinema, Booking, Payments, Retail and Support to report ready.

## Production deployment gates

- Select cloud/network, TLS ingress, registry, secret manager, private database connectivity, pool limits, exact proxy hop count and origin domains.
- Confirm CI quality checks pass. Build image tags from the commit SHA; publish only after registry/scanning/retention policy is selected. The current workflow builds but does not push.
- Configure a shared rate-limit store before multiple Gateway replicas. Configure external alert routing and an on-call owner before public traffic.
- Verify migration-forward procedure and restore against the target project. Record agreed RPO/RTO; this repository does not invent them.
- Confirm the UI page cutover is complete and the production build is not in fixture mode. Payment and Support stay unavailable while their product/owner gates remain open.

## Migration and restore

1. Take/verify a provider backup or snapshot and record its timestamp before applying a production migration.
2. Apply migrations forward through the approved release job. Do not edit an applied migration or run an unreviewed down script. Fix mistakes with a new forward migration.
3. If the migration or service fails, stop the release, preserve logs/request IDs, and use the owner-approved restore or forward-fix decision. Do not switch services to a different Supabase project or share another service's DB credential.
4. Recheck service readiness, runtime grants/RLS, migration status, health dashboards and synthetic user flows before reopening ingress.

## Key rotation

- Rotate domain tokens at both the calling Gateway and owning service. For Identity's internal token, coordinate Gateway and Identity. For the staff token, coordinate Support and Identity. For the Stars token, coordinate Booking and Identity. Update both before revoking the old value; current source accepts one token at a time, so plan a brief coordinated restart.
- Rotating `SESSION_COOKIE_SECRET` invalidates all sealed sessions. Announce reauthentication and rotate it independently from other service tokens.
- Rotate database passwords through the provider's supported procedure, update one service URL, restart and verify readiness, then revoke the old credential.
- Record operator, time, affected service, approval/ticket, validation and revocation completion in the chosen secrets/incident system. Never paste secrets into tickets or logs.

## Incident signals to wire

Create dashboards/alerts for API 5xx/429 and latency; Gateway dependency readiness; database pool wait/error; hold expiry/seat contention; oldest outbox and dead-letter counts; payment attempt provider state; Retail reservation expiry; Support consent/throttle outcomes; and backup/restore status. Alert thresholds, destinations and owners are deployment decisions still pending.
