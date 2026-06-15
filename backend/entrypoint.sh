#!/bin/sh
set -e

# Apply committed migrations if present; otherwise sync the schema directly
# (first-run bootstrap without a migration history).
if [ -d prisma/migrations ] && [ -n "$(ls -A prisma/migrations 2>/dev/null)" ]; then
  echo "Applying Prisma migrations..."
  npx prisma migrate deploy
else
  echo "No migrations found - syncing schema with prisma db push..."
  npx prisma db push --skip-generate
fi

# Seed when explicitly requested, or automatically on a fresh database
# (no users yet) so the demo account exists after the first `docker compose up`.
NEED_SEED=0
if [ "${SEED_ON_BOOT}" = "1" ] || [ "${SEED_ON_BOOT}" = "true" ]; then
  NEED_SEED=1
else
  USERS=$(node -e "const{PrismaClient}=require('@prisma/client');const p=new PrismaClient();p.user.count().then(c=>{process.stdout.write(String(c));return p.\$disconnect();}).catch(()=>process.stdout.write('-1'));" 2>/dev/null)
  if [ "$USERS" = "0" ]; then NEED_SEED=1; fi
fi

if [ "$NEED_SEED" = "1" ]; then
  echo "Seeding demo data..."
  node dist/db/seed.js
fi

echo "Starting NestJS server..."
exec node dist/main.js
