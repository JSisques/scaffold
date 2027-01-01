#!/usr/bin/env bash
# Checks the backups of infra/compose: that they are made alone, that a restore
# brings back the same rows, and that a failure neither loses data nor hides.
set -euo pipefail
cd "$(dirname "$0")/../../infra/compose"

export COMPOSE_PROJECT_NAME=backups COMPOSE_FILE=compose.yml
POSTGRES_PASSWORD=$(openssl rand -hex 16)
BACKUP_S3_SECRET_ACCESS_KEY=$(openssl rand -hex 16)
export POSTGRES_PASSWORD BACKUP_S3_SECRET_ACCESS_KEY BACKUP_KEEP=2
# Compose asks for them, but the API does not run here.
export AUTH_ISSUER=- AUTH_AUDIENCE=- # setup:if api
export AUTH_CLIENT_ID=- AUTH_CLIENT_SECRET=- AUTH_REDIRECT_URI=- # setup:if web

finish() {
  status=$?
  if [ "$status" -ne 0 ]; then
    echo "FAILED: ${step-start}"
    docker compose logs --tail 100 || true
  fi
  docker rm -f backups-s3 >/dev/null 2>&1 || true
  # Only the volumes of this project, `backups`.
  docker compose down -v || true
  exit "$status"
}
trap finish EXIT

check() {
  step=$1
  echo "--- $step"
}
in_backup() { docker compose exec -T backup "$@"; }
sql() { docker compose exec -T postgres psql -X -qAt -v ON_ERROR_STOP=1 -U scaffold "$@"; }
backups() { in_backup sh -c 'ls /backups'; }
count() { backups | wc -l | tr -d ' '; }
newest() { backups | tail -n 1; }
rows() { sql -d scaffold -c 'SELECT id, title, data, created_at FROM app.notes ORDER BY id'; }
fails() { if "$@"; then return 1; fi; }
# Fails, and says why.
fails_with() {
  local reason=$1 output
  shift
  if output=$("$@" 2>&1); then return 1; fi
  echo "$output"
  grep -q "$reason" <<<"$output"
}
# Waits for up to four minutes: a new container has two to become healthy.
eventually() {
  for _ in $(seq 120); do
    if "$@"; then return; fi
    sleep 2
  done
  return 1
}
health_is() {
  [ "$(docker inspect -f '{{.State.Health.Status}}' "$(docker compose ps -q backup)")" = "$1" ]
}
count_is() { [ "$(count)" = "$1" ]; }
newest_is_not() { [ "$(newest)" != "$1" ]; }

docker compose build backup

check "The first backup is made without anyone doing anything"
docker compose up -d --wait backup
count_is 1

check "Only the owner can read the files"
in_backup sh -c 'stat -c "%a %U" /backups /backups/*.dump' | sort -u |
  diff - <(printf '600 postgres\n700 postgres\n')

check "A restart makes another one only when the last one is old"
first=$(newest)
docker compose restart backup
sleep 5
[ "$(newest)" = "$first" ]
in_backup touch -d '2020-01-01 00:00' "/backups/$first"
docker compose restart backup
eventually newest_is_not "$first"
eventually health_is healthy

check "Only the last ones are kept"
sql -d scaffold <<'SQL'
CREATE SCHEMA app;
CREATE TABLE app.notes (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  title text NOT NULL,
  data jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO app.notes (title, data)
  SELECT 'Note ñ ' || n, jsonb_build_object('n', n) FROM generate_series(1, 1000) n;
SQL
before=$(rows)
in_backup backup now
good=$(newest)
count_is 2
fails grep -q "$first" <<<"$(backups)"

check "The backup goes back into an empty database, with the same rows"
sql -d postgres -c 'DROP DATABASE "scaffold"' -c 'CREATE DATABASE "scaffold"'
in_backup restore "$good"
[ "$(rows)" = "$before" ]

check "A database with data is not replaced without the confirmation"
sql -d scaffold -c "UPDATE app.notes SET title = 'changed'"
changed=$(rows)
fails_with 'not empty' in_backup restore "$good"
[ "$(rows)" = "$changed" ]

check "Nor while something uses it"
docker compose exec -T postgres psql -U scaffold -c 'SELECT pg_sleep(60)' >/dev/null 2>&1 &
sleep 2
fails_with 'in use' in_backup restore "$good" --replace
[ "$(rows)" = "$changed" ]
sql -d postgres -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE query LIKE 'SELECT pg_sleep%'" >/dev/null
wait

check "Nor with an incomplete backup"
in_backup cat "/backups/$good" | head -c 5000 >/tmp/incomplete.dump
fails_with 'The restore failed' in_backup restore - --replace </tmp/incomplete.dump
rm /tmp/incomplete.dump
[ "$(rows)" = "$changed" ]

check "With the confirmation it is, also from a file of outside"
in_backup cat "/backups/$good" >/tmp/outside.dump
in_backup restore - --replace </tmp/outside.dump
rm /tmp/outside.dump
[ "$(rows)" = "$before" ]
[ "$(sql -d postgres -c "SELECT count(*) FROM pg_database WHERE datname LIKE 'scaffold%'")" = 1 ]

check "A restore that cannot start says why"
sql -d postgres -c 'CREATE DATABASE "scaffold_restored"'
docker compose exec -T postgres psql -U scaffold -d scaffold_restored -c 'SELECT pg_sleep(60)' >/dev/null 2>&1 &
sleep 2
fails_with 'being accessed' in_backup restore "$good" --replace
[ "$(rows)" = "$before" ]
sql -d postgres -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE query LIKE 'SELECT pg_sleep%'" >/dev/null
wait
sql -d postgres -c 'DROP DATABASE "scaffold_restored"'

check "A file with another name does not count as a backup"
in_backup sh -c "cp /backups/$good /backups/scaffold-mine.dump && touch -d '2020-01-01 00:00' /backups/scaffold-mine.dump"
in_backup backup check
in_backup rm /backups/scaffold-mine.dump

check "A backup notices that PostgreSQL is gone"
kept=$(backups)
sql -d scaffold -c 'BEGIN; LOCK TABLE app.notes; SELECT pg_sleep(300)' >/dev/null 2>&1 &
sleep 2
in_backup backup now &
dump=$!
sleep 3
# Without its network it closes no connection, as when the server is gone.
docker network disconnect backups_default "$(docker compose ps -q postgres)"
fails wait "$dump"
[ "$(backups)" = "$kept" ]
docker compose restart postgres
wait
docker network connect --alias postgres backups_default "$(docker compose ps -q postgres)"
eventually in_backup pg_isready -q
in_backup backup now

check "A failed backup leaves the good ones, no incomplete one, and is noticed"
kept=$(backups)
# It fails in the middle of the dump, with a part of the file already written.
# The file of the table is another one, which does not exist.
sql -d scaffold -c 'CREATE TABLE app.zz_broken (id integer)' \
  -c "UPDATE pg_class SET relfilenode = 999999 WHERE relname = 'zz_broken'"
fails_with 'could not open file' in_backup backup now
[ "$(backups)" = "$kept" ]
in_backup sh -c '! test -e /backups/.partial'
eventually health_is unhealthy

check "It recovers"
sql -d scaffold -c "UPDATE pg_class SET relfilenode = oid WHERE relname = 'zz_broken'"
in_backup backup now
eventually health_is healthy

check "A failed copy outside is noticed, and deletes no backup"
export BACKUP_S3_BUCKET=copies/database BACKUP_S3_ENDPOINT=http://backups-s3:8080
export BACKUP_S3_ACCESS_KEY_ID=copies-key
kept=$(backups)
docker compose up -d backup
eventually health_is unhealthy
[ "$(backups)" = "$kept" ]

check "The copies outside are the same files"
docker run -d --name backups-s3 --network backups_default backups-backup \
  sh -c "mkdir -p /tmp/s3/copies && exec rclone serve s3 /tmp/s3 --addr :8080 \
    --auth-key $BACKUP_S3_ACCESS_KEY_ID,$BACKUP_S3_SECRET_ACCESS_KEY" >/dev/null
eventually docker compose exec -T backup backup copy
eventually health_is healthy
diff <(in_backup sh -c 'cd /backups && sha256sum *.dump') \
  <(docker exec backups-s3 sh -c 'cd /tmp/s3/copies/database && sha256sum *.dump')

check "A failed backup deletes none, and still copies the ones missing outside"
last=$(newest)
in_backup cp "/backups/$last" /backups/scaffold-20200101-000000.dump
in_backup rclone deletefile "s3:copies/database/$last"
kept=$(backups)
sql -d scaffold -c "UPDATE pg_class SET relfilenode = 999999 WHERE relname = 'zz_broken'"
fails_with 'The backup failed' in_backup backup now
[ "$(backups)" = "$kept" ]
in_backup rclone lsf s3:copies/database | grep -qx "$last"
sql -d scaffold -c "UPDATE pg_class SET relfilenode = oid WHERE relname = 'zz_broken'"
in_backup backup now

check "A restore does not wait for a copy to a bucket that does not answer"
kept=$(backups)
# It still accepts connections.
docker pause backups-s3 >/dev/null
in_backup backup copy &
copy=$!
sleep 3
in_backup timeout 60 restore "$(newest)" --replace
kill -0 "$copy"
docker unpause backups-s3 >/dev/null
wait "$copy" || true
[ "$(rows)" = "$before" ]

check "A backup waits for a restore, and has what it restored"
last=$(newest)
sql -d scaffold -c "UPDATE app.notes SET title = 'changed'"
in_backup sh -c "(head -c 3000 /backups/$last; sleep 8; tail -c +3001 /backups/$last) | restore - --replace" &
restore=$!
sleep 2
in_backup backup now
wait "$restore"
[ "$(newest)" != "$last" ]
in_backup restore "$(newest)" --replace
[ "$(rows)" = "$before" ]

check "Without the lock no backup is made"
kept=$(backups)
in_backup chmod 000 /backups/.lock
fails_with 'Permission denied' in_backup backup now
in_backup chmod 600 /backups/.lock
[ "$(backups)" = "$kept" ]

check "A value that would delete every backup is rejected"
fails_with 'must be whole numbers' docker compose run --rm --no-deps -e BACKUP_KEEP=0 backup backup now
[ "$(backups)" = "$kept" ]

check "No password is in the logs"
logs=$(docker compose logs)
fails grep -q -e "$POSTGRES_PASSWORD" -e "$BACKUP_S3_SECRET_ACCESS_KEY" <<<"$logs"

step=
echo "The backups work"
