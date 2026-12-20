# Booking and seat holds

Booking owns physical seat availability, temporary holds and their outbox events. Cinema owns the published
layout. Booking reads the current session layout through Cinema's private API and stores the versioned physical
seat IDs it reserved. A new layout version does not erase older holds or sold seats; physical seat IDs remain
unique across versions.

All routes are private and documented in [openapi.yaml](openapi.yaml). Create, read and release calls require the
Booking service token. Mutations and owner-scoped reads also require the X-CineVerse-Actor-Id header, which must be
supplied by the trusted gateway after Identity verifies the account. Booking does not accept an owner ID in JSON.
The public gateway does not yet set this header; public routing and browser cutover are P12.

HOLD_TTL_SECONDS defaults to 300 seconds in development and must be explicitly set in production. It is limited to
30–900 seconds. The worker expires holds in bounded batches; expiration, owned seat release and the outbox event
commit together. Creation retries use the same owner-scoped Idempotency-Key; a different payload with the same
key returns a conflict. Couple and triple seat groups must be selected in full.

The outbox is durable. P8 delivers Stars reserve/capture/release operations through an idempotent worker; general
business-event delivery and saga handling remain in P13. Realtime or cached seat maps never authorize a hold;
every write checks the current Cinema layout and locks inventory in Postgres. Cinema may close a session
after the layout read and before Booking commits. A cross-service reservation protocol is not available yet, so
that race remains an acceptance item before public cutover.

Checkout quotes request an authoritative ticket price from Cinema, bind it to the actor's active hold, and persist
ticket, fee, concession and total lines. Orders copy those immutable lines, recheck the Cinema quote and hold
expiry, and enter awaiting-payment state. Cancelling an awaiting-payment order releases its hold in the same
transaction; the expiry worker marks both expired together. Provider confirmation remains in P9.

The concession price table starts empty. No captured prices or seven-item menu have been imported. A concession
selection fails closed until its owner provides a published, source-attributed, currently valid price.

The Booking staff offer routes expose only currently valid, published concession prices and active published
promotion terms. They require the Booking service token plus a staff ID and sealed session forwarded by the
trusted gateway; Booking asks Identity to verify `booking.offers.read` for that same session. Responses are
bounded, locale-filtered, and `no-store`. The routes omit promotion code hashes and do not expose orders, member
details, claims, or draft offers. Offer editing and publication remain unavailable until the owner workflow is
approved.

P8 supports exclusive voucher or Stars benefits. Campaign codes are stored as hashes; published campaigns require
an approved funding owner and source, and no campaign is seeded. A claim reserves caps atomically with the order,
then releases on cancel/expiry or captures on payment confirmation. Stars balances are read and reserved by
Identity, with Booking recording the request in its outbox and returning a pending benefits status until the
Identity operation completes. The conversion rate and currency remain unset, so Stars redemption is disabled by
default. Payment must wait for `benefitsStatus: reserved`; P9 owns payment confirmation and calls the benefits
capture hook.

Set BOOKING_DATABASE_URL, BOOKING_SERVICE_TOKEN, CINEMA_SERVICE_URL, CINEMA_SERVICE_TOKEN,
CATALOG_SERVICE_URL, CATALOG_SERVICE_TOKEN,
IDENTITY_SERVICE_URL, IDENTITY_STAFF_SERVICE_TOKEN, and IDENTITY_STARS_SERVICE_TOKEN in the backend environment.
Only set
BOOKING_STARS_MINOR_PER_POINT and BOOKING_STARS_CURRENCY together after the exchange terms are approved. The
Booking database login must use only the `cineverse_booking_runtime` role in its dedicated PostgreSQL container.
