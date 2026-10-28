# Payments service

Payments stores immutable order amount/currency snapshots and idempotent attempt records. Attempt creation first
reads the owner-scoped Booking order through the private Booking API; callers cannot provide an amount, currency,
provider status or redirect URL. Orders must still be awaiting payment, unexpired, and have no pending/failed Stars
reservation.

No provider is contracted or configured. The current implementation records an attempt as
`provider_unconfigured` and returns `providerAvailable: false`; it cannot create a charge, redirect, QR code, or
success result. It exposes no callback endpoint until Finance supplies provider sandbox instructions, callback
signing rules, settlement currency, refund policy and late-success policy. Browser return URLs will report status
only when a real provider adapter is added. Never add card number or CVV fields.

The staff payment-attempt routes are read-only and require the Identity-verified
`payments.reconciliation.read` permission on every request. Until payment-review access is approved for a staff
role, Identity limits this permission to `platform_admin`. Responses omit order and member IDs, provider
references, idempotency hashes, and provider event identifiers/hashes. They are bounded and `no-store`; refund, settlement,
provider, and cross-service audit actions are not exposed by this view.

Set `IDENTITY_SERVICE_URL` and `IDENTITY_STAFF_SERVICE_TOKEN` for the staff API. The Payments database login
uses `cineverse_payments_runtime`. It needs its own URL and a `PAYMENTS_SERVICE_TOKEN` shared only with the
Gateway. Payments calls Booking with `BOOKING_SERVICE_TOKEN`; it does not query
Booking tables directly. Supabase project credentials and provider secrets are intentionally absent.
