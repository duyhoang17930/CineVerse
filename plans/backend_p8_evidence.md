# P8 evidence — promotion claims and Stars accounting

## Scope

Added `20261028000006_identity_stars_reservations.sql` for append-only Stars reservations with atomic balance
checks, idempotent reserve/capture/release operations and owner-scoped Identity runtime grants. Added private
Identity endpoints with a dedicated service token; no earned balances or user records are seeded.

Added `20261028000007_booking_promotions_stars.sql` for source-attributed, versioned promotion campaigns with
hashed codes, funding owner, exclusive discount rules, redemption/member caps and immutable claim snapshots.
Booking reserves caps in the order transaction and releases them on order cancellation or expiry. Payment capture
hooks transition promotion claims and queue Stars capture for the P9 callback path.

Checkout quotes can include one voucher or a Stars redemption. Campaign eligibility is bound to the owner, active
hold, session price quote and immutable discount line. Stars balances are read from Identity and reserve/capture/
release calls run from a retryable Booking outbox worker. Orders report a pending benefits status while a Stars
reservation is in flight; payment must wait for `reserved`.

No campaigns, codes, Stars balances, or redemption rates were seeded. The exchange rate and currency are unset by
default, so Stars redemption fails closed until finance approves both configuration values. Voucher stacking is
rejected; discount applies to ticket subtotal only.

## Checks

- `npm run build:backend` passed.
- `npm run typecheck:backend` passed.
- `docker compose -f compose.backend.yml config --quiet` passed.
- Formatting and `git diff --check` passed for supported source/docs formats.
- No automated or hosted database tests have been run.

## Pending acceptance

Migrations remain unapplied until the user creates the Supabase project. Verify migration syntax, Identity and
Booking grants/RLS, cap contention, member limits, ledger reserve/release idempotency, worker restart/retry behavior,
promotion cancellation/expiry, and cross-owner isolation on the hosted development project. Finance and product
must approve campaign terms, funding, eligibility and the Stars rate/currency before any data or exchange setting
is published. P9 must gate payment on a completed Stars reservation and use the capture hook only after verified
provider success.
