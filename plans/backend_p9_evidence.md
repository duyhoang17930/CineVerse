# P9 evidence — payment attempt boundary

Payments now owns a `payments` schema migration for immutable attempt snapshots and deduplicated provider event
identifiers. Its private API validates actor-scoped orders by calling Booking, rejects expired/non-payable orders
and waits for requested Stars reservations. Amount and currency are read from Booking and cannot be supplied by
the caller. Idempotency keys are stored as hashes. Status reads are owner-scoped and responses expose no provider
secrets or payment instrument data.

No provider was selected in P0. Attempt creation therefore persists `provider_unconfigured` and reports
`providerAvailable: false`. No success simulation or unverified callback path is exposed. Provider creation,
signature verification, retries/refunds, late-success compensation and reconciliation remain blocked on contract,
sandbox credentials and Finance's settlement/refund policy.

Checks: backend build and typecheck, Compose config, Prettier, and the unchanged UI production build are phase
checks. Hosted migration and provider acceptance remain pending until the user creates Supabase and Finance names a
provider. No automated tests were run.
