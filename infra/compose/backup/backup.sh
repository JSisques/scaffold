#!/usr/bin/env bash
# Makes the backups of the database. See README.md in infra/compose.
#
#   backup schedule   makes them every BACKUP_INTERVAL_HOURS, forever
#   backup now        makes one and copies it outside
#   backup copy       copies outside the ones that are not there yet
#   backup check      fails if there is no recent backup, or something failed
set -euo pipefail
shopt -s nullglob
umask 077

interval=$BACKUP_INTERVAL_HOURS
keep=$BACKUP_KEEP
if ! [[ $interval =~ ^[1-9][0-9]{0,4}$ && $keep =~ ^[1-9][0-9]{0,4}$ ]]; then
  echo "BACKUP_INTERVAL_HOURS and BACKUP_KEEP must be whole numbers from 1 to 99999" >&2
  exit 1
fi

partial=/backups/.partial
# What failed and has not worked since. They are not in the volume, so a change of
# the settings, which creates the container again, forgets them.
dump_failed=/tmp/dump-failed
copy_failed=/tmp/copy-failed

# One backup or copy at a time, until this process ends: a backup deletes the old
# files, which a copy could be reading.
lock() {
  exec 8>/backups/.copy-lock
  flock 8
}

# Whether the last backup has less than these hours.
newer_than() {
  local files=(/backups/scaffold-[0-9]*.dump)
  ((${#files[@]} > 0)) &&
    (($(date +%s) - $(stat -c %Y "${files[-1]}") < $1 * 3600))
}

dump() {
  local file
  file=/backups/scaffold-$(date -u +%Y%m%d-%H%M%S).dump
  # After the server restarts, both containers start at the same time.
  for _ in {1..30}; do
    if pg_isready -q; then break; fi
    sleep 2
  done
  # It gets its name only when it is complete and on the disk. The keepalives
  # notice a server that is gone, which otherwise takes two hours.
  if ! { pg_dump -Fc -f "$partial" \
    -d "keepalives_idle=30 keepalives_interval=10 keepalives_count=3" && mv "$partial" "$file"; }; then
    rm -f "$partial"
    touch "$dump_failed"
    echo "The backup failed" >&2
    return 1
  fi
  rm -f "$dump_failed"
  echo "Created $(basename "$file")"

  local files=(/backups/scaffold-[0-9]*.dump)
  if ((${#files[@]} > keep)); then
    rm -- "${files[@]:0:${#files[@]}-keep}"
  fi
}

copy() {
  [ -n "$BACKUP_S3_BUCKET" ] || return 0
  # A copy never changes: a damaged file here must not replace a good one there.
  # With the last slash, an error of the connection is reported as what it is.
  # The limits are for a server that does not answer: `schedule` tries again.
  if ! rclone copy --retries 1 --low-level-retries 3 --timeout 1m \
    --ignore-existing --include 'scaffold-[0-9]*.dump' \
    /backups "s3:$BACKUP_S3_BUCKET/"; then
    touch "$copy_failed"
    echo "The copy outside the server failed" >&2
    return 1
  fi
  rm -f "$copy_failed"
}

case ${1-} in
  schedule)
    # The ones of before the copy was turned on, or that a restart interrupted.
    "$0" copy || true
    while true; do
      # The age comes from the files, so a restart neither skips nor repeats one.
      if [ -e "$dump_failed" ] || ! newer_than "$interval"; then
        "$0" now || sleep 540
      elif [ -e "$copy_failed" ]; then
        "$0" copy || sleep 540
      fi
      sleep 60
    done
    ;;
  now)
    lock
    # Not while a restore replaces the database. A restore only waits for the dump,
    # never for a copy, which can take long.
    exec 9>/backups/.lock
    flock 9
    status=0
    dump || status=1
    flock -u 9
    # Also when the dump failed: an earlier backup can be missing outside.
    copy || status=1
    exit "$status"
    ;;
  copy)
    lock
    copy
    ;;
  check)
    if [ -e "$dump_failed" ]; then
      echo "The last backup failed"
      exit 1
    elif [ -e "$copy_failed" ]; then
      echo "The last copy outside the server failed"
      exit 1
    # One hour more, for the time that it takes.
    elif ! newer_than $((interval + 1)); then
      echo "There is no recent backup"
      exit 1
    fi
    ;;
  *)
    echo "Usage: backup schedule|now|copy|check" >&2
    exit 1
    ;;
esac
