# Deployment and recovery runbook

## Local Compose deployment

1. Copy `.env.backend.example` to `.env` and replace the local sample credentials if the environment is shared.
2. Start the stack with `docker compose -f compose.backend.yml up --build`.
3. Wait for the seven PostgreSQL containers, the one-shot migration service, the seven domain apps and Gateway health checks.
4. Gateway readiness includes Identity, Catalog, Cinema, Booking, Payments, Retail and Support. Only Gateway is published on port 3001; PostgreSQL ports 54331–54337 are available to local tools.
5. Keep `.env` out of Git. Do not pass admin database URLs or passwords to application services.

## Production deployment gates

- Select cloud/network, TLS ingress, registry, secret manager, private database connectivity, pool limits, exact proxy hop count and origin domains.
- Confirm CI quality checks pass. Build image tags from the commit SHA; publish only after registry/scanning/retention policy is selected. The current workflow builds but does not push.
- Configure a shared rate-limit store before multiple Gateway replicas. Configure external alert routing and an on-call owner before public traffic.
- Define backups and verify restore separately for all seven service databases and each media volume. Record agreed RPO/RTO; this repository does not invent them.
- Confirm the UI page cutover is complete and the production build is not in fixture mode. Payment and Support stay unavailable while their product/owner gates remain open.

## Migration and restore

1. Back up each service database before applying production migrations and record the snapshot timestamp.
2. Apply migrations forward through the approved release job. The migration ledger is stored in each database; do not edit an applied migration or run an unreviewed down script. Fix mistakes with a new forward migration.
3. If a migration or service fails, stop the release, preserve logs/request IDs, and use the owner-approved restore or forward-fix decision. Restore only the affected service database unless the incident requires a broader recovery.
4. Recheck service readiness, runtime grants, migration status, health dashboards and synthetic user flows before reopening ingress.

## Key rotation

- Rotate domain tokens at both the calling Gateway and owning service. For Identity's internal token, coordinate Gateway and Identity. For the staff token, coordinate Support and Identity. For the Stars token, coordinate Booking and Identity. Update both before revoking the old value; current source accepts one token at a time, so plan a brief coordinated restart.
- Rotating `SESSION_COOKIE_SECRET` invalidates all sealed sessions. Announce reauthentication and rotate it independently from other service tokens.
- Rotate database passwords through the selected PostgreSQL procedure, update only the matching service configuration, restart and verify readiness, then revoke the old credential.
- Record operator, time, affected service, approval/ticket, validation and revocation completion in the chosen secrets/incident system. Never paste secrets into tickets or logs.

## Incident signals to wire

Create dashboards/alerts for API 5xx/429 and latency; Gateway dependency readiness; database pool wait/error; hold expiry/seat contention; oldest outbox and dead-letter counts; payment attempt provider state; Retail reservation expiry; Support consent/throttle outcomes; and backup/restore status. Alert thresholds, destinations and owners are deployment decisions still pending.
