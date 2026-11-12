#!/bin/sh
set -eu

case "${CINEVERSE_DB_SERVICE:-}" in
  identity|catalog|cinema|booking|payments|retail|support)
    service="$CINEVERSE_DB_SERVICE"
    ;;
  *)
    echo 'CINEVERSE_DB_SERVICE must name one CineVerse domain service.' >&2
    exit 1
    ;;
esac

schema="$service"
owner_role="cineverse_${service}_owner"
runtime_role="cineverse_${service}_runtime"

psql --set ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  --set "runtime_password=${CINEVERSE_RUNTIME_PASSWORD:?CINEVERSE_RUNTIME_PASSWORD is required}" <<SQL
CREATE ROLE ${owner_role} NOLOGIN NOINHERIT NOBYPASSRLS;
CREATE ROLE ${runtime_role} LOGIN NOINHERIT NOBYPASSRLS PASSWORD :'runtime_password';
GRANT ${owner_role} TO ${POSTGRES_USER};
CREATE SCHEMA ${schema} AUTHORIZATION ${owner_role};
REVOKE ALL ON SCHEMA ${schema} FROM PUBLIC;
GRANT USAGE ON SCHEMA ${schema} TO ${runtime_role};
ALTER DEFAULT PRIVILEGES FOR ROLE ${owner_role} IN SCHEMA ${schema}
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO ${runtime_role};
ALTER DEFAULT PRIVILEGES FOR ROLE ${owner_role} IN SCHEMA ${schema}
  GRANT USAGE, SELECT ON SEQUENCES TO ${runtime_role};
ALTER DEFAULT PRIVILEGES FOR ROLE ${owner_role}
  REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
SQL
