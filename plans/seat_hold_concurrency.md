# Seat holds and race conditions

When two customers pick the same seat at the same moment, only one of them gets it. CineVerse
does not use Redis for this. Everything runs in the booking service's PostgreSQL database
(`booking` schema): transactions, advisory locks, row locks, and constraints and triggers. Any
change to seat holds or checkout must keep the guarantees below.

## Main files

| Concern | Location |
|---|---|
| Hold creation, release, expiry | `services/booking/src/repository.ts` |
| Checkout (seats become sold) | `services/booking/src/checkout-repository.ts` |
| Background expiry sweep | `services/booking/src/worker.ts` |
| Hold length setting | `services/booking/src/config.ts` (`HOLD_TTL_SECONDS`) |
| Tables, constraints, triggers | `db/migrations/20261028000004_seat_inventory_holds.sql` |

## Tables

- `booking.seat_holds`: one row per hold. It has an owner, an idempotency key, a status
  (`active`, `released`, `expired` or `confirmed`) and `expires_at`.
- `booking.seat_inventory`: one row per seat per session and layout version. It has a `state`
  (`available`, `blocked`, `held` or `sold`), plus `current_hold_id`, `hold_expires_at` and
  `sold_order_id`.
- `booking.hold_seats`: links a hold to its seats.
- `booking.hold_events_outbox`: hold events (`seat_hold.created`, `.released`, `.expired`),
  written in the same transaction as the change.

## Creating a hold (`createHold`)

All of these steps run in one transaction.

1. **Retry guard.**
   `pg_advisory_xact_lock(hashtextextended('seat-hold:' || owner || ':' || idempotencyKey, 0))`.
   If the client retries with the same key, it gets the existing hold back
   (`replay: true`) and no second hold is created. If the same key is reused with different
   seats, the request is rejected.
2. **Session lock.** `lockSession()` calls
   `pg_advisory_xact_lock(hashtextextended(sessionId, 1))`. Hold writes for the same session run
   one at a time, while different sessions run in parallel. This is the main protection.
3. **Clear expired holds.** `expireSessionHolds()` expires the session's due holds first, so
   their seats are free again before the seats are checked.
4. **Check the layout.** `synchronizeLayout()` and `validateWholeSeatGroups()` make sure couple
   and triple seats are held as a whole group.
5. **Lock the seats.**

   ```sql
   select ... from booking.seat_inventory
   where session_id = $1 and layout_version = $2 and seat_id = any($3)
   order by seat_id for update
   ```

   Seat ids are sorted before this query, so two transactions always lock seats in the same
   order and cannot deadlock. If any seat is not `available`, the request fails with
   `409 SEAT_UNAVAILABLE`.
6. **Claim the seats.** Insert the `seat_holds` row with
   `expires_at = now() + ttl`, then run:

   ```sql
   update booking.seat_inventory set state = 'held', current_hold_id = $hold, ...
   where ... and seat_id = any($3) and state = 'available'
   ```

   If fewer rows change than were requested, the transaction is rolled back and the request
   fails with `SEAT_UNAVAILABLE`.
7. Insert the `hold_seats` links and a `seat_hold.created` outbox event, then commit.

A unique-constraint error raised anywhere in this flow is returned as
`409 SEAT_UNAVAILABLE`, never as a 500.

## Database rules (they apply even if the service code has a bug)

From `20261028000004_seat_inventory_holds.sql`:

- **One active claim per seat.** This partial unique index makes a double hold or double sale
  of a seat impossible:

  ```sql
  create unique index seat_inventory_one_active_seat_idx
    on booking.seat_inventory (session_id, seat_id)
    where state in ('held', 'sold');
  ```

- **Each state has matching fields.** Check constraints enforce:
  - `available` and `blocked` have no hold, no expiry and no order;
  - `held` has a hold and an expiry;
  - `sold` has an order and no hold.
- **Hold length cap:** `expires_at <= created_at + interval '15 minutes'`.
- **Triggers on `seat_holds`:**
  - rows cannot be deleted;
  - identity, owner and expiry cannot be changed;
  - only valid status changes are accepted;
  - a hold cannot be expired before its deadline;
  - an expired hold cannot be confirmed.
- **Triggers on `seat_inventory`:**
  - rows cannot be deleted;
  - a seat's identity and layout cannot be changed;
  - a held seat must match an active hold;
  - a held seat can only be released by the hold that owns it;
  - a seat can only be sold from a confirmed hold;
  - every seat in a group must be held together;
  - a new hold must own every seat it links.

## Expiry

- **Hold length.** `HOLD_TTL_SECONDS` defaults to 300 and must be between 30 and 900. It must be
  set explicitly in production.
- **Background sweep.** `worker.ts` runs `expireDueHolds()` every 5 seconds. Each batch takes
  up to 100 due holds with `for update skip locked`, so the sweep never waits on holds that
  live requests have locked, and several workers can run at once. A batch marks the holds
  `expired`, sets their seats back to `available`, expires any order still awaiting payment and
  writes `seat_hold.expired` events.
- **Expiry on access.** Creating a hold expires the session's due holds first. Reading or
  releasing a hold expires that hold if it is past its deadline (`expireOneHold`). Correctness
  therefore does not depend on when the sweep runs.

## Release and checkout

- **Release** locks the hold row (`for update`) and checks that no paid or in-progress order is
  linked to it. It then marks the hold `released`, frees the seats and writes an event.
- **Checkout** (`checkout-repository.ts`) locks the hold, the order and the seat rows
  (`order by link.seat_id for update of inventory`, again in sorted order), then moves the seats
  from `held` to `sold`. The trigger allows that change only from a confirmed hold.

## Why PostgreSQL and not Redis

- The hold and the seat state change in a single transaction, so they can never disagree.
- The partial unique index is the final guarantee, whatever path the code takes.
- No second store needs to be kept in sync or recovered after a crash.

**Trade-off:** hold requests for the same session run one at a time. With a few hundred seats
per session, that cost is small. A Redis pre-lock would only be worth adding for extreme
on-sale spikes, and the PostgreSQL rules above would still decide which customer gets the seat.

## Rules for future changes

- Take `lockSession()` before reading or changing any session's seat inventory.
- Lock seats in sorted `seat_id` order.
- Change seat state with guarded updates (`where state = 'available'`) and check the number of
  rows changed.
- Keep hold, seat and outbox writes in the same transaction.
- Do not drop or loosen the partial unique index or the state triggers.
