# P14 evidence — security and operations source readiness

## Implemented

- Added explicit Express trusted-proxy hop configuration. It defaults to zero and is bounded to five; Gateway rate limits use the resulting Express client IP.
- Gateway readiness now checks Identity and all six domain services. Compose defines process liveness checks for each service.
- Added Identity-backed staff authorization. Support staff routes require the common service token, a distinct staff-tool token, an active Identity session whose user ID matches the staff actor header, and a role permission check. Identity runtime can no longer insert or modify staff roles. Support case reads, status changes and notes are written to the append-only access audit.
- Added owner-only role assignment audit. The `identity.user_role_events` trail is append-only; assignment/revocation requires an actor and reason in transaction-local settings. Staff role rows cannot be updated in place.
- Added least-privilege permission mapping for support, content, venue, pricing, inventory and offer roles. Support is the only domain service that consumes the mapping; other admin APIs remain future work.
- Added CI for format, backend/frontend build/typecheck, production dependency audit, Gitleaks and non-publishing Docker image builds. Added Dependabot schedules. No test command is run in CI.
- Added security, staff provisioning, deployment/recovery, migration-forward and key rotation runbooks.

## Checks

- Backend build, backend typecheck, UI build, Compose config, source/docs formatting and diff checks — passed locally. No automated tests were added or run.
- GitHub Actions, dependency audit, secret scan and Docker image builds — configured in CI; the workflow was not run locally.
- SQL grants, RLS, staff role audit, deployment image startup, secret rotation, backup restore and hosted readiness — pending hosted acceptance.

## Unresolved operations gates

- No hosting vendor, ingress/network, registry, secret manager, alert destination, on-call owner, SLO/RPO/RTO or production data topology has been selected. CI builds SHA-tagged images but does not publish them.
- The in-memory rate limiter is safe for one process but must use a shared store before horizontal Gateway scaling.
- Staff authorization and SQL provisioning are implemented, but there is no staff dashboard or content, venue, price, inventory or promotion administration workflow.
- The Docker database containers are defined but have not been started here; role/grant and recovery drills remain unverified.
