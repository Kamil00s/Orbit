#!/usr/bin/env bash
# First-time setup: puts a random database password into .env.
#   cp .env.example .env && ./scripts/bootstrap.sh
# Safe to run again: it changes nothing once the password is set or the database exists.

set -euo pipefail           # stop on the first error instead of going on half-done
cd "$(dirname "$0")/.."     # repo root, no matter where the script was started from

if [ ! -f .env ]; then
  cp .env.example .env
fi

if ! grep -q "change-me" .env; then
  echo "Hasło w .env jest już ustawione — nic nie zmieniam."
  exit 0
fi

# Postgres saves the password when it creates the database. Changing it only in .env later
# would lock the app out of its own data.
if [ -d data/pg ]; then
  echo "Baza w data/pg już istnieje i ma stare hasło — nie zmieniam .env." >&2
  exit 1
fi

# 48 random hex characters: no symbols that would break the DATABASE_URL address
password=$(head -c 32 /dev/urandom | sha256sum | cut -c1-48)
sed "s/change-me/$password/g" .env > .env.tmp
mv .env.tmp .env
chmod 600 .env              # only the owner may read the file with the password

echo "Gotowe: .env ma losowe hasło do bazy. Teraz: docker compose up -d --build"
