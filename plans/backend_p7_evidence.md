# P7 evidence — checkout quotes and booking orders

## Scope

Added migration 20261028000005_booking_orders_checkout.sql for source-attributed concession price versions, owner-scoped checkout quotes, immutable ticket/fee/concession/discount line snapshots, orders, legal transitions and deferred checks that reproduce quote/order totals from lines. Orders retain hold, layout and session versions. The outbox records order create, cancel and expiry in the same transaction as state changes.

Booking now asks Cinema for server-priced ticket quotes, binds those quotes to an active hold, rechecks the live Cinema quote and hold before order creation, and supports owner-scoped quote/order reads, idempotent create and cancellation. The expiry worker now expires an awaiting-payment order together with its hold. Payment completion remains P9; discounts and Stars remain P8.

The concession price table is empty. There are no imported menus, prices or captured totals. Concession requests fail closed until a source owner publishes current price records. Guest checkout remains disabled.

## Checks

- `npm run build:backend` passed.
- `npm run typecheck:backend` passed.
- `npm run build` passed; the existing UI source was not changed.
- `docker compose -f compose.backend.yml config --quiet` passed.
- Prettier check and `git diff --check` passed.
- No automated or hosted database tests have been run.

## Pending acceptance

The migration remains unapplied until the user creates the Supabase project. Verify migration syntax and runtime-role grants, price-owner approval, expiry/cancel races, idempotent order creation, line-total reconstruction and cross-owner access on the hosted development project. The gateway actor-header integration remains P12.
