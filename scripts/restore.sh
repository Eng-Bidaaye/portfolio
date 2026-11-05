#!/usr/bin/env bash
# Restore a backup made by backup.sh.  Usage: ./scripts/restore.sh backups/db-YYYYMMDD-HHMMSS.dump [backups/uploads-….tar.gz]
set -euo pipefail
cd "$(dirname "$0")/.."
[ -f "${1:-}" ] || { echo "Usage: $0 <db-dump> [uploads-tar.gz]"; exit 1; }
# Read only what's needed: .env is written for Docker Compose and isn't always valid shell.
env_value() { sed -n "s/^$1=//p" .env | tail -n 1 | tr -d '"\r'; }
POSTGRES_USER="$(env_value POSTGRES_USER)"
POSTGRES_DB="$(env_value POSTGRES_DB)"
read -r -p "This REPLACES the current database. Type 'restore' to continue: " ok
[ "$ok" = "restore" ] || exit 1
docker compose stop app
docker compose exec -T db pg_restore -U "${POSTGRES_USER:-bidaaye}" -d "${POSTGRES_DB:-bidaaye}" --clean --if-exists --no-owner < "$1"
if [ -n "${2:-}" ]; then
  docker compose run --rm --no-deps -T --entrypoint sh app -c "tar -C /app/server -xzf -" < "$2"
fi
docker compose start app
echo "Restore complete."
