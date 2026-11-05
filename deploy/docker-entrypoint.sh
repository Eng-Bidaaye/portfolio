#!/bin/sh
# Applies pending migrations, optionally seeds, then starts the app.
set -e
echo "Applying database migrations…"
npx prisma migrate deploy
if [ "${SEED_ON_START:-false}" = "true" ]; then
  echo "Seeding (idempotent — existing content is never overwritten)…"
  npx tsx prisma/seed.ts
fi
exec "$@"
