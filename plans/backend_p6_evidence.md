# P6 evidence — seat inventory and temporary holds

## Scope

Added migration 20261028000004_seat_inventory_holds.sql for versioned physical seat inventory, owner-scoped holds, immutable seat links, and a transactional outbox. Database constraints and triggers enforce legal hold and seat transitions, full grouped-seat holds, session/layout consistency, and one held or sold owner per physical seat across layout versions. Booking runtime receives only the table operations needed for reading, creating, releasing and expiring holds; it cannot rewrite hold or seat identity.

Added Cinema's private validated session-layout endpoint and Booking's private OpenAPI contract. Booking provides a no-store seat map, atomic hold create/read/release, idempotency, a bounded expiry worker and outbox writes. The gateway must supply the verified actor ID; Booking never accepts ownership from the request body. Hold duration is configurable from 30 to 900 seconds, with a 300-second development default. UI adapters remain fixture-backed.

## Checks

- Backend workspace build and typecheck passed.
- Targeted Prettier check and git diff check passed.
- Docker Compose configuration parsed successfully.
- Existing UI production build passed; UI source files are untouched.
- Dependency installation completed with zero reported vulnerabilities.
- Automated and hosted database tests have not been run.

## Pending acceptance

The migration remains unapplied because the user will create the Supabase project later. Concurrent last-seat claims, expiry/release races, runtime-role grants, and the gap between Cinema's layout read and Booking's commit remain acceptance gates before public cutover. The gateway actor-header integration is part of P12.
