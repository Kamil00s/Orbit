#!/usr/bin/env bash
# Replaces the whole database with the one saved in a backup file.
#   ./scripts/restore.sh backups/orbit-2026-12-27_030000.dump
# The current data is backed up first, so a wrong restore can be undone.

set -euo pipefail

if [ $# -ne 1 ] || [ ! -f "$1" ]; then
  echo "Usage: ./scripts/restore.sh backups/<file>.dump" >&2
  exit 1
fi

file=$(realpath "$1")       # full path, because the next line changes the folder
cd "$(dirname "$0")/.."

# Listing the contents fails when the file isn't a backup. Better to know before deleting anything.
docker compose exec -T db pg_restore --list < "$file" > /dev/null

read -r -p "This replaces ALL current data with $(basename "$file"). Type 'yes' to continue: " answer
if [ "$answer" != "yes" ]; then
  echo "Nothing changed."
  exit 1
fi

./scripts/backup.sh

docker compose stop api worker     # nobody should use the database while we replace it

# dropdb --force also closes connections that are still open, e.g. from a local backend
docker compose exec -T db sh -c \
  'dropdb --force -U "$POSTGRES_USER" "$POSTGRES_DB" && createdb -U "$POSTGRES_USER" "$POSTGRES_DB"'
docker compose exec -T db sh -c \
  'pg_restore --exit-on-error -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < "$file"

docker compose up -d api worker    # on start api also runs migrations newer than the backup

echo "Restored from $file"
