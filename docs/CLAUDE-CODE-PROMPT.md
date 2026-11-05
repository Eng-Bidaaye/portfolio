Read CLAUDE.md first and follow its hard rules for the whole task.

Goal: take the BIDAAYE portfolio from "working on my PC" to clean, professional, automated and production-ready. Work through the phases in order. After each phase, run the checks, fix what fails, and give me a 3-line status before moving on. Don't stop between phases unless a hard rule says to ask me.

PHASE 1 - Verify the current state
- Start the project database (port 5544), then run: npm install, both typechecks, npm test, npm run build.
- Start the API and website, open http://localhost:5173 and /admin, and confirm the pages load with no console errors.
- List every error, warning and failing check you find before changing anything.

PHASE 2 - Clean up
- Delete only what CLAUDE.md lists as safe to delete.
- Find and remove unused files, exports, dependencies and dead code. Run `npx knip` or equivalent, check each finding by hand, and keep anything used dynamically (e.g. the Prisma generated client, seed assets).
- Fix the npm allow-scripts warnings by adding an allowScripts config for @prisma/engines, esbuild and prisma.
- Fix the PowerShell RemoteException noise in scripts/windows/setup.ps1.

PHASE 3 - Fix and upgrade
- Upgrade recharts 2 to 3 and adjust the analytics charts. Check visually that they still render.
- Update other dependencies within their current major versions. Don't move Prisma to the 8.x pre-release.
- Fix every warning and console error from Phase 1. Add a regression test for each real bug.

PHASE 4 - Professional code quality
- Add ESLint (typescript-eslint, react-hooks, jsx-a11y) and Prettier with one shared config. Add root scripts: lint, lint:fix, format, format:check.
- Fix all lint errors. Don't disable rules to make errors disappear; for any rule you keep off, explain why in the config.
- Keep code style, naming and folder structure consistent. Don't do big rewrites.

PHASE 5 - Automation
- Run git init with a proper .gitignore, then make a first commit. Confirm no secrets, .env, .local, uploads or setup-log.txt are tracked.
- Add a GitHub Actions CI workflow (.github/workflows/ci.yml) that runs on push and PR:
  - npm ci, lint, format:check, both typechecks
  - prisma generate and prisma migrate deploy against a postgres:16 service container
  - npm test and npm run build
  - a Docker image build (no push)
- Add Dependabot (npm and GitHub Actions, weekly) and a PR template with a short checklist.
- Add a pre-commit hook (husky and lint-staged) that runs lint and format on staged files only.

PHASE 6 - Production readiness
- If Docker Desktop is installed, build the image and run docker compose locally with a temporary .env and self-signed certs. Check /api/health, the homepage, admin login, an upload and the CV download through Nginx. If Docker isn't installed, tell me, and still validate the Dockerfile and compose file as far as possible.
- Re-check security:
  - npm audit shows 0 high or critical.
  - CSP, HSTS and cookie flags are correct in production mode.
  - Rate limits work, and no secrets or stack traces leak.
  - Uploads reject SVG, HTML and disguised files.
- Run Lighthouse (or the equivalent) on the homepage, a project page and the certifications page, on mobile and desktop. Fix issues until performance, accessibility, best practices and SEO are all 90 or higher, or explain any that aren't.
- Run an accessibility audit (axe) on all public pages and the main admin screens, in light and dark mode. Target: 0 violations.
- Update README.md, docs/DEPLOYMENT.md and CLAUDE.md so they match the final state exactly.

PHASE 7 - Final report
Give me one report with:
- What you changed, grouped by phase
- What you actually ran and the results: numbers, not "should work"
- Anything still untested or blocked, and why
- The exact commands to run locally and to deploy
- The content I still need to provide (the EDIT ME drafts)

Rules for the whole task:
- Never claim something passed unless you ran it and saw it pass.
- Never invent personal, professional or project facts. Ask me instead.
- Ask before: pushing to GitHub, deploying to a server, deleting anything not listed as safe, or adding a large dependency.
- If a step fails 3 times, stop and tell me what you tried.
