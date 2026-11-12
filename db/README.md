# Local PostgreSQL containers

The backend runs seven independent PostgreSQL 17 containers, one database per data-owning service:

| Service | Compose container | Database | Host port |
| --- | --- | --- | ---: |
| Identity | `identity-db` | `cineverse_identity` | 54331 |
| Catalog | `catalog-db` | `cineverse_catalog` | 54332 |
| Cinema | `cinema-db` | `cineverse_cinema` | 54333 |
| Booking | `booking-db` | `cineverse_booking` | 54334 |
| Payments | `payments-db` | `cineverse_payments` | 54335 |
| Retail | `retail-db` | `cineverse_retail` | 54336 |
| Support | `support-db` | `cineverse_support` | 54337 |

Each database has its own named data volume, owner role and restricted runtime login. Services connect only to their
own database. Cross-service data is exchanged through the private service APIs. The initial development migration
creates Identity's local password/session tables and the business tables owned by each service.

## Start and stop

From the repository root:

```powershell
Copy-Item .env.backend.example .env
docker compose -f compose.backend.yml up --build
```

The one-shot `db-migrate` container waits for all seven databases to become healthy, applies each migration once, and
loads the generated development seeds. The gateway is available at `http://localhost:3001`. The database host ports
are published for local database tools; domain service ports remain private to the Compose network.

Stop the services with `docker compose -f compose.backend.yml down`. This keeps database and media volumes. Removing
volumes with `docker compose -f compose.backend.yml down --volumes` permanently deletes their local data.

Copy the environment template before editing passwords. Keep passwords URL-safe because the Compose file uses them
inside PostgreSQL connection URLs. Replace all sample secrets before using any non-local environment. Media files
are stored in persistent per-service `catalog-media-data`, `cinema-media-data`, and `retail-media-data` volumes.

The host-run service URLs in `.env.backend.example` use the published ports above. To run the migration script from a
host, define all seven `*_MIGRATION_URL` values with the PostgreSQL admin login; the Compose migration container
already receives those URLs. Do not give admin URLs to application services.

Regenerate development fixture seeds after changing their source fixtures:

```sh
npm run db:seed:generate
```

Seeds contain reference data only. They intentionally omit live media, active showtimes, retail stock and account data.
