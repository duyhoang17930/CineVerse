# P11 evidence — Support feedback intake

Support persists validated name, email, optional phone and feedback text only after `consentAccepted: true` and an
approved `SUPPORT_CONSENT_VERSION` are supplied. The example keeps that version blank, and the API returns
unavailable until owners publish exact consent copy. Contact data is limited to the Support schema; shared HTTP
logs record route and status only. Requests are idempotent, use a keyed email hash, and are limited to one
submission per email per minute. A honeypot is accepted without storage. Attachments and career applications remain
absent.

Staff list/detail/status/note routes require the private service token and a distinct staff token plus a staff actor
ID. Status and note changes append audit events. Case content is purged only after the configured retention period
and only when resolved or marked spam; consent fingerprints and non-PII audit metadata remain. Gateway does not
expose staff routes. A future staff tool must authenticate and authorize roles before forwarding the actor ID.

Checks: backend build and typecheck, Compose config, Prettier, and the unchanged UI production build. Consent text,
staff identity integration, Docker migration execution and PII retention acceptance remain pending. No automated tests or
database checks were run.
