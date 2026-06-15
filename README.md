# Enterprise Warehouse Management System

Containerized full-stack inventory control platform with analytics dashboard.

## Stack
- **Frontend** — Next.js 14 (App Router), Tailwind CSS, shadcn-style components, Recharts
- **Backend** — NestJS 10, Prisma ORM, class-validator
- **Auth** — JWT (`passport-jwt`) + bcrypt; global guard with public opt-out
- **Database** — MySQL 8.4
- **Infra** — Docker Compose (3 services + healthchecks + volume)

## Layout
```
.
├── frontend/                 # Next.js app  (port 3000)
├── backend/                  # NestJS API   (port 4000, prefix /api)
│   └── prisma/schema.prisma  # Prisma data model (MySQL)
└── docker-compose.yml
```

## Run
```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
docker compose up --build
```

Each service owns its own env file — `backend/.env` (DB + JWT + CORS) and
`frontend/.env` (`NEXT_PUBLIC_API_URL`). There is no shared root `.env`.

- UI:      http://localhost:3000
- API:     http://localhost:4000/api
- Health:  http://localhost:4000/api/health
- MySQL:   localhost:3307  (maps to the container's 3306; host port 3307 avoids
  clashing with a MySQL already running on the host — see `docker-compose.yml`)

## Authentication
All API routes require a bearer token **except** `POST /api/auth/register`,
`POST /api/auth/login` and `GET /api/health`, which are marked `@Public()`.
Protection is enforced globally by `JwtAuthGuard` registered as an `APP_GUARD`.

- The frontend stores the JWT in `localStorage`, sends it as
  `Authorization: Bearer <token>`, and signs the user out automatically on `401`.
- Pages: `/login` and `/register` (open self-signup → `STAFF` role). Sign-out
  lives in the top-bar user menu.

Seeded login: `admin@stockpile.dev` / `Password123!`
(roles: `admin@`, `manager@`, `staff@`, all same password)

## Prisma & migrations
The data model lives in `backend/prisma/schema.prisma`; the Prisma client is
generated via `prisma generate` (runs automatically as a `postinstall` hook).

On startup the backend container applies committed migrations with
`prisma migrate deploy`, or — when no migrations exist — syncs the schema with
`prisma db push` (see `backend/entrypoint.sh`).

```bash
# inside ./backend
npm run prisma:generate    # regenerate the Prisma client
npm run db:migrate:dev     # create + apply a migration in development
npm run db:migrate         # apply committed migrations (prisma migrate deploy)
npm run db:studio          # open Prisma Studio
```

## Seed data
The seed script wipes and repopulates the DB with demo data covering every
enum value, every product stock state (healthy / low / at-safety / out),
every transaction type, and every notification type & severity.

On the **first** `docker compose up` (empty database — no users yet) the
container seeds this demo data automatically, so the demo account works out of
the box. Subsequent boots leave existing data untouched.

```bash
# inside ./backend (local — uses ts-node)
npm run db:seed:dev

# from a running container (compiled JS)
docker compose exec backend npm run db:seed

# force a re-seed on boot (wipes + repopulates)
SEED_ON_BOOT=1 docker compose up --build
```

## Key API endpoints
- `POST   /api/auth/register`          (public — creates a `STAFF` user)
- `POST   /api/auth/login`             (public — returns `{ accessToken, user }`)
- `GET    /api/auth/me`                (current user)
- `GET    /api/health`                 (public)
- `GET    /api/categories`             `POST/PATCH/DELETE /api/categories[/:id]`
- `GET    /api/products`               `POST/PATCH/DELETE /api/products[/:id]`
- `GET    /api/transactions`           `POST /api/transactions`   (recalculates stock atomically; emits notifications)
- `GET    /api/analytics/dashboard?months=6`
- `GET    /api/notifications`          `?unread=true` filter, `?limit=N`
- `GET    /api/notifications/unread-count`
- `PATCH  /api/notifications/:id/read`
- `PATCH  /api/notifications/read-all`
- `DELETE /api/notifications/:id`      `DELETE /api/notifications/read` (clears all read)

All endpoints except the three public ones above require
`Authorization: Bearer <token>`.
