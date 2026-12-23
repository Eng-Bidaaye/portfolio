# CLAUDE.md — BIDAAYE portfolio platform

Read this before doing anything in this repository.

## What this is
Personal brand portfolio + admin CMS for **Aweis Ahmed Sabrie (Eng. Bidaaye)**.
Official headline (keep exactly): **AI Engineer | Digital Health & Health Information Systems | Data & Automation**
Brand: blue `#0072B0` (primary), orange `#F4811F` (accent only), navy `#102A43`. Fonts: Archivo (display), IBM Plex Sans (body).

## Stack (do not change without asking)
- `client/` React 19, Vite 7, TypeScript, Tailwind CSS 4, Framer Motion, TanStack Query, Lucide
- `server/` Node 22+, Express 5, TypeScript, Zod 4, **Prisma 7** (`prisma-client` generator → `server/src/generated/prisma`, `@prisma/adapter-pg`), PostgreSQL 16
- npm workspaces (root `package.json`). Deploy: Dockerfile, docker-compose.yml (db + app + nginx), `deploy/nginx/`

## This machine (Windows 11, PowerShell)
- Project PostgreSQL 16 lives in `.local\pgsql`, data in `.local\pgdata`, **port 5544** (another PostgreSQL uses 5432; leave it alone).
- Start DB: `.\.local\pgsql\bin\postgres.exe -D .\.local\pgdata -p 5544 -c listen_addresses=localhost`
- DB login: `bidaaye` / `bidaaye`, databases `bidaaye` and `bidaaye_test`. `server\.env` holds `DATABASE_URL` and `TEST_DATABASE_URL` on 5544.
- Run: `npm run dev:server` (API :4000) and `npm run dev:client` (site :5173, proxies /api). Or VS Code Ctrl+Shift+B.
- One-click helpers: `SETUP-WINDOWS.bat` (scripts/windows/setup.ps1), `START-BIDAAYE.bat`.
- Use PowerShell syntax. Windows PowerShell 5.1 has no `&&`; run commands separately.

## Commands
| Task | Command (from repo root unless noted) |
|---|---|
| Install | `npm install` |
| Type check | `npm run typecheck --workspace server` · `npm run typecheck --workspace client` |
| Tests (68, real DB) | `npm test` |
| Build | `npm run build` |
| Prisma (in `server/`) | `npx prisma generate` · `npx prisma migrate deploy` · `npx prisma migrate dev --name x` · `npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script` |
| Seed (idempotent) | `npm run db:seed` |
| Admin user | `cd server; npm run admin:create -- --email x@y.z --name "Name"` |

## Hard rules
1. **Never invent facts** about the owner: no fake jobs, dates, certificates, clients, testimonials, results or skill percentages. Unknowns stay as unpublished drafts containing `EDIT ME` (the API refuses to publish them). Ask the owner for real data.
2. Never delete or modify `Cover-img/` or `MY Bran/` (original brand assets).
3. Never commit secrets: `.env`, `LOCAL-POSTGRES-PASSWORD.txt`, `.local/`, `setup-log.txt`, uploads.
4. Never expose confidential government/healthcare data: no patient data, internal IPs, credentials or private source code. Projects about RAAD EHR / HMIS / warehouse are `isConfidential: true`.
5. Keep all tests passing. Add a test for every bug fix and every new API behaviour.
6. Schema changes go through `prisma migrate dev` (new migration). Never edit an applied migration.
7. Keep security as is or stronger: CSRF on `/api/admin` + `/api/auth`, httpOnly SameSite=Strict session cookie (hashed in DB), bcrypt, rate limits, Helmet CSP, magic-byte upload checks, private visitor attachments, no IPs in analytics.
8. Accessibility: WCAG 2.1 AA. Respect `prefers-reduced-motion`. Light + dark mode.
9. Ask before: deleting anything not listed as safe below, adding big dependencies, pushing to GitHub, deploying.

## Known open items
- Docker image / `docker compose up` never tested (no Docker where it was built).
- SMTP email (password reset, inquiry alerts) never tested.
- `scripts/backup.sh` / `restore.sh` never run.
- `recharts@2` is deprecated → upgrade to v3 (admin analytics charts in `client/src/admin/AdminPages.tsx`).
- npm 11 `allow-scripts` warnings for `@prisma/engines`, `esbuild`, `prisma` → configure `allowScripts` in root package.json.
- Setup log shows `System.Management.Automation.RemoteException` lines (PowerShell 5.1 wrapping native stderr) → cosmetic, fix in `scripts/windows/setup.ps1`.
- No ESLint/Prettier, no CI, repo not yet under git.
- Content drafts awaiting the owner's real data (search admin for "needs info").

## Safe to delete
`_to_delete/`, `setup-log.txt` (regenerated), `**/dist`, `server/.test-uploads`.

## Key files
- API rules per content type: `server/src/resources.ts` · validation: `server/src/lib/schemas.ts`
- Certificates (provider detection, verification rules): `server/src/lib/certificates.ts`
- SEO meta/sitemap/robots: `server/src/routes/seo.ts`
- Admin UI engine: `client/src/admin/ResourcePage.tsx`, `fields.tsx`, `configs.tsx`
- Docs: `README.md`, `docs/DEPLOYMENT.md`, `docs/COMPLETION-REPORT.md`










<!-- cloude-code-toolbox:mcp-skills-awareness-begin -->

### MCP & Skills awareness (Claude Code ToolBox)

_Last synced: 2026-12-22T11:53:20.405Z._

- **Full report:** `.claude/cloude-code-toolbox-mcp-skills-awareness.md` in this workspace (auto-overwritten on each scan). Use it as ground truth for configured servers and skill folders.
- **MCP:** For **live tools** in Claude Code, enable the matching server via `/mcp`. Servers are configured in `~/.claude.json` (user) and `.mcp.json` (project).
- **When the user’s task matches a server** (e.g. Confluence work and a **Confluence** / **Atlassian** MCP is listed), **prefer that server id** and plan on tool use—not only file search.
- **Skills:** Folders below contain `SKILL.md`; attach or cite paths in chat when relevant.

#### Workspace MCP

- `d:\01 Projects\portfolio\.mcp.json` _(workspace: portfolio)_ — _file missing_

_No active workspace servers in mcp.json._

#### User MCP

- `C:\Users\Eng-Bidaaye\.claude.json` — _no servers defined_

_No active user-scoped servers in mcp.json._

#### Project skills

_None found (or no workspace open)._

#### User skills

_None found._

<!-- cloude-code-toolbox:mcp-skills-awareness-end -->
