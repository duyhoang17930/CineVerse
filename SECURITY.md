# Security model and disclosure

## Trust boundaries

- Browsers call the public Gateway BFF. They never receive a service token, database URL/password, SMTP credentials, or internal service hostname.
- Gateway routes are an explicit allow-list. Authenticated requests are verified by Identity; downstream actor IDs come from Identity's session result, not a browser header.
- Browser mutations require an allow-listed `Origin` and the CSRF double-submit token. Session cookies are HttpOnly, SameSite=Lax, sealed by Identity, Secure and `__Host-` prefixed in production.
- Domain services authenticate private calls with distinct service tokens and use only their owning PostgreSQL container and runtime role. Production network isolation and database grant verification are deployment gates.
- Staff actions require the staff-tool service token, an active Identity session, a matching actor ID and an Identity-owned role check. The Gateway does not expose staff routes.
- Support cases and staff notes are private PII. HTTP request logs omit bodies, cookies, auth tokens, user IDs and upstream URLs. Support retention is explicit in production.

## Operational controls in source

- Express JSON bodies are capped at 100 KiB, Helmet headers are enabled, responses carry request IDs, and graceful shutdown closes active connections before service pools stop.
- Gateway rate limits use `request.ip`. `TRUST_PROXY_HOPS` defaults to `0`; configure the exact number of trusted ingress hops only after the network path is fixed. Do not set Express trust proxy to `true` or accept client-supplied forwarding headers directly.
- Gateway readiness checks Identity and every domain service. Docker Compose liveness checks each process. CORS origins are exact origins, not wildcard patterns.
- CI runs formatting, TypeScript builds/typechecks, dependency audit, Gitleaks and non-publishing image builds. The pipeline does not run automated tests in this phase.
- Identity runtime can read staff roles but cannot assign/revoke them. Staff role changes require an owner database session, an actor UUID and a reason code; an append-only audit row is created in the same transaction.

## Residual production gates

- The Docker topology and migration source are implemented. Database startup, migration execution, runtime grant denial, local media persistence and backup restore still require validation in an environment with Docker available.
- No production ingress, cloud, secret manager, registry, broker, alert destination, SLO, RPO/RTO or on-call owner has been selected. The CI workflow builds but does not publish images.
- The production UI remains fail-closed until page-level BFF cutover. Payment initiation and Support submissions remain disabled until a provider and feedback consent policy are approved.
- The in-memory rate-limit store is per-process. Replace it with a shared store before horizontally scaling public Gateway instances; support request throttling also has a database-backed email limit.
- Staff authorization and role provisioning are implemented as service/SQL foundations, but there is no staff dashboard or content/venue/pricing administration UI.

## Secret and incident response

Keep `.env` outside version control and provision each service token independently with at least 32 random characters. Rotate a service token by updating the caller and owner service configuration together, restart both, then revoke the old value. Rotate the session cookie secret as a separate operation; this invalidates existing sealed sessions and requires users to sign in again. Never place service tokens, database passwords, SMTP credentials or media signing keys in `VITE_*` variables.

For suspected account compromise, revoke the user's Identity sessions in the Identity database, rotate the relevant service/cookie keys, inspect request IDs and append-only support/role audit data, and preserve database/provider logs before cleanup. For data exposure, stop public ingress at the selected hosting layer and involve the security/data owner; this repository does not select a hosting control plane.

Report security issues privately to the repository owner rather than opening a public issue. No monitored disclosure address has been configured yet.
