#!/usr/bin/env bash
# Daily backup: PostgreSQL dump + uploaded files, kept for $KEEP_DAYS days.
# Cron (as the deploy user):  15 2 * * * cd /opt/bidaaye && ./scripts/backup.sh >> backups/backup.log 2>&1
set -euo pipefail
cd "$(dirname "$0")/.."
KEEP_DAYS="${KEEP_DAYS:-14}"
STAMP="$(date +%Y%m%d-%H%M%S)"
mkdir -p backups
# Read only what's needed: .env is written for Docker Compose and isn't always valid shell.
env_value() { sed -n "s/^$1=//p" .env | tail -n 1 | tr -d '"\r'; }
POSTGRES_USER="$(env_value POSTGRES_USER)"
POSTGRES_DB="$(env_value POSTGRES_DB)"
docker compose exec -T db pg_dump -U "${POSTGRES_USER:-bidaaye}" -d "${POSTGRES_DB:-bidaaye}" --format=custom --no-owner > "backups/db-$STAMP.dump"
docker compose exec -T app tar -C /app/server -czf - uploads > "backups/uploads-$STAMP.tar.gz"
find backups -name 'db-*.dump' -mtime +"$KEEP_DAYS" -delete
find backups -name 'uploads-*.tar.gz' -mtime +"$KEEP_DAYS" -delete
echo "$(date -Is) backup ok: db-$STAMP.dump uploads-$STAMP.tar.gz"
# Copy backups off the server too (e.g. rclone to cloud storage) — a backup on the same disk is not enough.
