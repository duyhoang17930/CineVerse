# Support service

Support accepts bounded contact fields and a message only after explicit consent. It captures the configured
consent version, stores a keyed email hash for retry/throttle controls, and returns a generic receipt reference.
A repeated request with the same `Idempotency-Key` replays the same receipt. Submissions from the same email are
limited to one per minute; a honeypot field is silently accepted without storage. No files, careers applications,
or CVs are accepted.

`SUPPORT_CONSENT_VERSION` must name approved and published consent text before submissions are stored. It is blank
in the example environment, so submissions fail closed until privacy/product owners approve the copy. In
development, retention defaults to 180 days; production requires explicit `SUPPORT_RETENTION_DAYS`. Resolved and
spam cases are purged after that period; open or in-progress cases remain until staff close them. Consent and audit
events retain case identifiers, action/status data and a request fingerprint after case content is purged. Contact
fields and message content are PII and remain in the dedicated Support database; request bodies are not logged.

Staff list/detail/status/note routes require both the private Support service token and a distinct staff service
token, plus a staff actor ID. They are not exposed through Gateway. Before a staff tool calls these routes, it must
authenticate the staff member and verify their support role; the actor ID header is trusted only from that internal
tool. The service uses a dedicated `cineverse_support_runtime` login. No attachment or external email delivery
workflow is enabled.
