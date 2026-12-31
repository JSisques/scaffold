#!/usr/bin/env bash
# Restores a backup. See README.md in infra/compose.
#
# It reads it into a new database, and only replaces the current one if that works.
set -euo pipefail

usage() {
  echo "Usage: restore <file of /backups, or - to read it from the input> [--replace]" >&2
  exit 1
}

file=${1-}
replace=${2-}
if [ -z "$file" ] || [ $# -gt 2 ] || [[ -n $replace && $replace != --replace ]]; then
  usage
fi

if [ "$file" != - ]; then
  file=/backups/$(basename "$file")
  if [ ! -f "$file" ]; then
    echo "There is no $file. These are the backups:" >&2
    ls /backups >&2
    exit 1
  fi
  exec <"$file"
fi

# Without the notices of what does not exist.
export PGOPTIONS="-c client_min_messages=warning"
sql() {
  psql -X -q -At -v ON_ERROR_STOP=1 -d "$1" -c "$2" </dev/null
}

# No backup is made in the meantime: it would use the database.
exec 9>/backups/.lock
if ! flock -n 9; then
  echo "Waiting for the backup, or its copy outside, that is in progress" >&2
  flock 9
fi

tables=$(sql "$PGDATABASE" "SELECT count(*) FROM information_schema.tables
  WHERE table_schema NOT IN ('pg_catalog', 'information_schema')")
if [ "$tables" -gt 0 ] && [ -z "$replace" ]; then
  echo "The database is not empty: it has $tables tables. Nothing was changed." >&2
  echo "To DELETE what it has and restore the backup, add --replace" >&2
  exit 1
fi

clients=$(sql postgres "SELECT count(*) FROM pg_stat_activity
  WHERE datname = '$PGDATABASE' AND backend_type = 'client backend'")
if [ "$clients" -gt 0 ]; then
  echo "The database is in use by $clients connections. Nothing was changed." >&2
  echo "Stop the API and the worker first" >&2
  exit 1
fi

restored=${PGDATABASE}_restored
replaced=${PGDATABASE}_replaced
failed() {
  echo "The restore failed. The database was not changed." >&2
  dropdb --if-exists "$restored" || true
}
# Left by a restore that was interrupted.
dropdb --if-exists "$restored"
dropdb --if-exists "$replaced"

trap failed EXIT
createdb -T template0 "$restored"
pg_restore --exit-on-error -d "$restored"
# In one transaction: there is always a complete database with the name.
sql postgres "ALTER DATABASE $PGDATABASE RENAME TO $replaced;
  ALTER DATABASE $restored RENAME TO $PGDATABASE"
trap - EXIT

dropdb "$replaced"
echo "Restored"
