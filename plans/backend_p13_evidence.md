# P13 evidence — event delivery foundation

## Implemented

- Added versioned event envelope validation with stable event IDs, event types, occurrence time, aggregate identity and object payload.
- Added a broker-neutral `EventPublisher` contract. The outbox relay uses `FOR UPDATE SKIP LOCKED`, per-aggregate ordering, expiring leases, bounded exponential retry, stable event ID idempotency keys and a durable dead-letter state.
- Added Inbox receipt tables for Booking and Retail and `consumeEventOnce`, which records a receipt and runs the consumer side effect in the same transaction. Failed handlers roll the receipt back; duplicate event IDs with changed content are rejected; valid redeliveries do not run twice.
- Extended Booking and Retail outboxes with stable IDs/version, attempt timestamp, lease, safe error type and dead-letter metadata. Runtime grants allow only the delivery columns to be updated; event identity and version remain immutable.
- Kept Booking `stars.*` commands on the existing direct Identity worker. That worker now ignores dead-lettered rows, retries at most 20 times with bounded backoff and records a safe error type for operational review.

## Checks

- `npm run build:backend` — passed.
- `npm run typecheck:backend` — passed.
- `npm run build` — passed.
- `docker compose -f compose.backend.yml config --quiet` — passed.
- `npm run format:check`, Markdown formatting checks and `git diff --check` — passed.
- No automated tests or hosted migration checks are included in this phase.

## Broker and database gates

- P0 still requires the platform owner to choose a durable broker and define availability, retention/archive, dead-letter review, credentials and production topology. The relay is an injectable source implementation only; no service starts a publisher and no events are currently forwarded.
- No broker is selected or silently activated. The outbox relay remains a broker-neutral source implementation.
- Apply `20261028000011_booking_event_delivery.sql` and `20261028000011_retail_event_delivery.sql` through the Docker migration service. Verify runtime grants, leases, publisher acceptance, duplicate/reordered events, poison messages, restart/replay and consumer side effects against synthetic development data.
- Checkout saga persistence, event-fed projections and operational age alerts remain pending broker choice and provider wiring.
