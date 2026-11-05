# BIDAAYE — Professional Portfolio Platform

**Aweis Ahmed Sabrie (Eng. Bidaaye)**
AI Engineer | Digital Health & Health Information Systems | Data & Automation
*Building Intelligent Solutions Through Technology. Think. Build. Innovate.*

A full-stack personal brand platform: public portfolio website + secure admin CMS.
Every public section is read from PostgreSQL and managed from `/admin` — no code edits needed.

---

## Contents

1. [What's inside](#whats-inside)
2. [Project structure](#project-structure)
3. [Local development (Windows + WSL2)](#local-development-windows--wsl2)
4. [Prisma commands](#prisma-commands)
5. [Admin login setup](#admin-login-setup)
6. [Environment variables](#environment-variables)
7. [Testing](#testing)
8. [Production deployment](#production-deployment) → full guide in [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md)
9. [Content you still need to add](#content-you-still-need-to-add)

---

## What's inside

| Layer | Technology |
|---|---|
| Front end | React 19, Vite 7, TypeScript, Tailwind CSS 4, Framer Motion, Lucide icons, TanStack Query |
| Back end | Node.js 22, Express 5, TypeScript, Zod 4 validation |
| Database | PostgreSQL 16 + **Prisma 7** (`prisma-client` generator + `@prisma/adapter-pg`) |
| Security | bcrypt, httpOnly SameSite=Strict session cookie (hashed in DB), CSRF token, RBAC (Admin/Editor), Helmet CSP/HSTS, rate limits, magic-byte upload checks |
| Deploy | Docker multi-stage image, Docker Compose (Postgres + app + Nginx), Ubuntu 24.04, Cloudflare-ready |

**Public pages:** Home (animated hero, three pillars, featured work), About, Experience timeline, Projects (search, filter, sort, detail pages, gallery), Skills, Certifications (search, filter, preview, external links), Education, Events (+detail), Blog (+article, tags, sharing), Services, Work With Me (inquiry form with attachment), Contact, 404, sitemap.xml, robots.txt.

**Admin (`/admin`):** dashboard, analytics, inquiries, projects, experience, certificates (URL provider detection, verification), certificate categories, provider registry, education, skills & categories, events, blog (Markdown editor with preview, scheduling), services, testimonials, homepage & profile settings (headline, rotating titles, section order, pillars, About, availability, SEO, footer), CV & documents, media library, navigation, social links, users & roles, activity log, my account.

## Project structure

```
portfolio/
├── client/                     React + Vite front end
│   ├── public/                 favicon, theme-init.js, logo.svg
│   └── src/
│       ├── admin/              admin dashboard (lazy-loaded bundle)
│       │   ├── AdminApp.tsx        admin routes
│       │   ├── ResourcePage.tsx    generic list + editor (search, filters, publish, reorder, delete)
│       │   ├── fields.tsx          form engine: text, markdown, dates, tags, media picker, nested lists
│       │   ├── configs.tsx         field/column config per content type
│       │   ├── Certificates.tsx    URL detection, preview, verification
│       │   ├── Settings.tsx        homepage/profile/SEO settings
│       │   └── AdminPages.tsx      login, reset, dashboard, inquiries, media, users, analytics, audit
│       ├── components/         Layout, Logo, HeroVisual (canvas), RotatingTitle, cards, ui
│       ├── lib/                api client (CSRF), types, formatting, site hooks
│       └── pages/public/       all public pages
├── server/                     Express API
│   ├── prisma/
│   │   ├── schema.prisma       23 models
│   │   ├── migrations/         SQL migrations (see note below)
│   │   ├── seed.ts             idempotent seed — only confirmed facts are published
│   │   └── seed-assets/        profile photo + social sharing image
│   ├── prisma.config.ts        Prisma 7 config (datasource URL, seed command)
│   ├── src/
│   │   ├── app.ts              Express app, security headers, static + SPA serving
│   │   ├── config.ts           validated environment
│   │   ├── db.ts               Prisma client (pg driver adapter)
│   │   ├── resources.ts        CRUD definitions + per-module rules
│   │   ├── lib/                schemas, certificates, uploads, analytics, audit, security, mailer
│   │   ├── middleware/         auth/session/CSRF/roles, errors
│   │   ├── routes/             public, auth, seo (sitemap, robots, meta tags), admin/*
│   │   └── scripts/            createAdmin.ts (admin:create / admin:reset-password)
│   └── tests/                  Vitest + Supertest (81 tests)
├── deploy/                     docker-entrypoint.sh, nginx/*.conf, certs/
├── scripts/                    backup.sh, restore.sh
├── docs/                       DEPLOYMENT.md, COMPLETION-REPORT.md
├── Dockerfile, docker-compose.yml, .env.example
├── Cover-img/, MY Bran/        your original brand assets (unchanged)
└── package.json                npm workspaces (server, client)
```

## Local development (Windows + WSL2)

Requirements: **Node.js 22+**, **PostgreSQL 16** (native, or `docker run`), Git. Run these in your WSL2 Ubuntu terminal.

```bash
cd "/mnt/d/01 Projects/portfolio"

# 1. Install dependencies (also downloads Prisma's engines)
npm install

# 2. Start PostgreSQL (pick one)
docker run -d --name bidaaye-db -e POSTGRES_USER=bidaaye -e POSTGRES_PASSWORD=bidaaye \
  -e POSTGRES_DB=bidaaye -p 5432:5432 postgres:16-alpine
#   …or with a native install:
#   sudo -u postgres psql -c "create user bidaaye with password 'bidaaye' createdb;" -c "create database bidaaye owner bidaaye;"

# 3. Configure
cp server/.env.example server/.env

# 4. Database
cd server
npx prisma generate          # generates the client into src/generated/prisma
npx prisma migrate deploy    # applies prisma/migrations
npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script
#   ↑ run right after migrate deploy: empty output means the migration matches the schema (see note below)
npm run db:seed              # content + first admin from ADMIN_* in .env
cd ..

# 5. Run — two terminals, both in the project folder
npm run dev:server    # terminal 1: API on :4000
npm run dev:client    # terminal 2: site on :5173 (hot reload)
```

Open <http://localhost:5173> (site) and <http://localhost:5173/admin> (admin).

> **Tip:** WSL2 is faster if the project lives inside the Linux filesystem (e.g. `~/projects/portfolio`) rather than `/mnt/d/…`.

**Production-like local run** (one server, like Docker):

```bash
npm run build
cd server && CLIENT_DIST=../client/dist APP_URL=http://localhost:4000 npm start
# → http://localhost:4000
```

## Prisma commands

Run from `server/`:

| Task | Command |
|---|---|
| Generate the client | `npx prisma generate` (also runs in `npm run build`) |
| Apply migrations (any environment) | `npx prisma migrate deploy` |
| Create a new migration after editing `schema.prisma` | `npx prisma migrate dev --name describe_change` |
| Check migration status | `npx prisma migrate status` |
| Check the migrated DB matches the schema (empty output = match) | `npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script` |
| Seed (safe to re-run) | `npm run db:seed` |
| Browse data | `npx prisma studio` |
| Reset a dev DB (destroys data) | `npx prisma migrate reset` |

> **About the initial migration.** `prisma/migrations/20261105000000_init/migration.sql` was **hand-written** in Prisma's SQL conventions, because the build environment could not download Prisma's schema engine. It was applied and checked with `psql` against PostgreSQL 16, and every automated test ran against it. It has **not** yet been generated or applied by the Prisma CLI. On your machine, run the `migrate diff` command above once. If it prints anything other than an empty migration, run `npx prisma migrate dev --name align_schema` to add a corrective migration.

## Admin login setup

There is no public registration. Create the first admin in one of three ways:

1. **Seed:** set `ADMIN_EMAIL`, `ADMIN_NAME`, `ADMIN_PASSWORD` in `.env` → `npm run db:seed` (only when no users exist).
2. **CLI (any time):** `cd server && npm run admin:create -- --email you@example.com --name "Your Name"` (prompts for the password, hidden).
3. **Reset a forgotten password:** `npm run admin:reset-password -- --email you@example.com` (signs out all sessions).

Password policy: 10+ characters with upper-case, lower-case and a number.
Roles: **Admin** (everything) and **Editor** (content only. Can't manage users, the provider registry or certificate verification).
After signing in, change the seeded password in **Admin → My account**.

## Environment variables

`server/.env` (development) or root `.env` (Docker). Templates: `server/.env.example`, `.env.example`.

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `DATABASE_URL` | yes | — | PostgreSQL URL (Compose builds it from `POSTGRES_*`) |
| `SESSION_SECRET` | yes | — | ≥32 chars. Keys session-token hashing. Production refuses dev values |
| `APP_URL` | yes | `http://localhost:5173` | Public URL. Used in reset links and CORS |
| `NODE_ENV` | | `development` | `production` enables Secure cookies, HSTS, strict errors |
| `PORT` | | `4000` | API port |
| `SESSION_TTL_HOURS` | | `12` | Admin session lifetime |
| `ANALYTICS_SALT` | | — | Salt for the daily anonymous visitor hash |
| `UPLOAD_DIR` | | `./uploads` | Uploaded files (`public/` web-served, `private/` never served) |
| `MAX_UPLOAD_MB` | | `10` | Per-file upload limit (visitor attachments: 5 MB) |
| `CLIENT_DIST` | | — | Path to built client. When set, Express serves the site with SEO meta tags |
| `TRUST_PROXY` | | `1` | Proxy hops to trust (Nginx = 1) |
| `CORS_ORIGINS` | | — | Extra dev origins, comma-separated |
| `SMTP_HOST/PORT/USER/PASS/FROM` | | — | Optional email for password resets + inquiry alerts |
| `NOTIFY_EMAIL` | | — | Where new-inquiry alerts go |
| `ADMIN_EMAIL/NAME/PASSWORD` | | — | First admin created by the seed |
| `POSTGRES_DB/USER/PASSWORD` | Docker | — | Database container credentials |
| `SEED_ON_START` | Docker | `false` | Run the idempotent seed on container start |

## Testing

```bash
cd server
npm test               # Vitest + Supertest against a real PostgreSQL test DB
```

The suite recreates the database `bidaaye_test` from `prisma/migrations/*.sql` on each run. Override it with `TEST_DATABASE_URL`. The database user needs `CREATEDB` (the commands above grant it).

Coverage: auth (cookies, CSRF, logout, reset tokens, no registration), RBAC, CRUD → public sync, slugs, confidential projects, unsafe-URL rejection, SQL-injection attempt, settings validation, reordering, audit log, blog drafts/scheduling, certificate provider detection (12 platforms + look-alike domains), duplicate detection, verification rules, expiry, uploads (magic bytes, SVG/HTML rejected, path traversal), media replace/usage, CV versioning + download, contact/hire forms, spam honeypot, private attachments, analytics privacy, sitemap/robots, and the publish guard for "EDIT ME" drafts.

Type checks: `npm run typecheck --workspace server` and `npm run typecheck --workspace client`.

## Production deployment

Short version (details, TLS options, Cloudflare and backups in **[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)**):

```bash
# on an Ubuntu 24.04 server with Docker installed
git clone <your repo> /opt/bidaaye && cd /opt/bidaaye
cp .env.example .env && nano .env          # set every CHANGE value
# put fullchain.pem + privkey.pem in deploy/certs/
docker compose up -d --build
docker compose logs -f app                  # watch migrations + startup
# after first start: set SEED_ON_START=false and remove ADMIN_PASSWORD from .env
```

## Content you still need to add

The seed publishes only facts you've confirmed. Items marked **needs info** in the admin are drafts. The server refuses to publish anything that still contains `EDIT ME`.

- Start date for your Regional Data Officer role (Admin → Experience)
- Network Supervisor role: organisation and dates (draft)
- Bachelor of Computer Information Technology: institution and dates (draft)
- Master's start date (Admin → Education)
- LinkedIn URL (Admin → Social links → publish it)
- Your CV PDF (Admin → CV & documents)
- Certificates (Admin → Certifications: paste each Coursera/Udemy/… URL)
- Project details and real outcomes, GitHub links for public projects, cover images
- Event dates and photos; publish the District HMIS training event once dated
- Your first article (the "Starting My AI Engineer Track" draft)
