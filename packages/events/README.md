# Shared event delivery foundation

`@cineverse/events` provides the version 1 event envelope, a durable outbox relay, and a transaction-scoped inbox deduplicator. The relay uses `FOR UPDATE SKIP LOCKED` claims and database leases so multiple workers can share an outbox. Delivery is acknowledged only after the publisher reports durable acceptance. A publish succeeds before the outbox mark commits, so duplicate delivery is expected and consumers must use `consumeEventOnce` with the inbox insert and side effects in the same database transaction.

The publisher is an injected `EventPublisher`. This package intentionally contains no broker credentials or vendor client. The relay supports Booking and Retail outbox tables; Booking `stars.*` command rows are reserved for the existing direct Identity worker and are excluded from broker publishing. Inbox receipts also store a canonical envelope fingerprint and reject an event ID reused with different content.

The relay is not started by a service until an owner selects a broker, retry/archive policy and credentials. Its event IDs, versions, lease metadata, bounded retries and dead-letter state can be applied in advance. `dead_lettered_at` retains poison or repeatedly failed outbox rows for audit and later replay; it does not silently delete them.
