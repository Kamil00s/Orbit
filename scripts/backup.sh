#!/usr/bin/env bash
# Saves the whole database to one file in backups/ and deletes files older than 30 days.
#   ./scripts/backup.sh
# On the server cron runs it every night (see README).

set -euo pipefail           # stop on the first error, so a failed backup never deletes old ones
umask 077                   # new files are readable only by their owner: this is private data
cd "$(dirname "$0")/.."     # repo root, no matter where the script was started from

mkdir -p backups
file="backups/orbit-$(date +%Y-%m-%d_%H%M%S).dump"

# pg_dump runs inside the db container, where POSTGRES_* are already set (that's why '...').
# -T = no terminal, because cron doesn't have one. --format=custom = compressed, for pg_restore.
# Written under a temporary name first: a file ending with .dump is always a finished backup.
# The name is always the same, so the next run overwrites what a failed one left behind.
docker compose exec -T db sh -c \
  'pg_dump --format=custom -U "$POSTGRES_USER" "$POSTGRES_DB"' > backups/unfinished.tmp
mv backups/unfinished.tmp "$file"

find backups -name 'orbit-*.dump' -mtime +30 -delete

echo "Backup saved: $file"
