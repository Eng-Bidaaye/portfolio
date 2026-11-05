# BIDAAYE Portfolio Platform — Completion Report

Date: 5 November 2026 · Delivered to `D:\01 Projects\portfolio`

## 1. Summary

A complete full-stack platform: public portfolio website, secure admin CMS, PostgreSQL database through Prisma 7, privacy-friendly analytics, SEO, and Docker/Nginx deployment. Every public section is database-driven and editable from `/admin`.

Your existing folders `Cover-img/` and `MY Bran/` were not modified. The profile photo was cropped for the site to remove the unverified "3 years experience" text, and a 1200×630 social-sharing image was generated from it.

## 2. Implemented features

**Public site**
- Animated hero:
  - 7 rotating titles, with *AI Engineer* emphasised.
  - Fixed-height box, so no layout jump.
  - Respects reduced-motion settings.
  - Canvas "data-pixel network" drawn from the logo's pixel squares. It pauses when off-screen.
- Official headline shown consistently in the hero, About, footer, page metadata, JSON-LD and the social image.
- Three pillars, with AI Engineering visually primary.
- Pages: About (biography, journey, learning track kept separate from experience, values, ambitions, privacy note), Experience timeline, Projects, Skills, Certifications, Education, Events (+detail), Blog (+article), Services, Work With Me, Contact and 404.
  - **Projects:** search, category filter and sort, all kept in the URL so views can be shared. Detail pages have a gallery lightbox and related projects. Confidential projects hide repository and live links and show a notice instead.
  - **Skills:** labels such as "Professional" or "Learning", with no percentages.
  - **Certifications:** search, category filter, image/PDF preview, and View Certificate / Verify Credential links with `noopener noreferrer`.
  - **Blog:** categories, tags, pagination, reading time, related articles, share links.
  - **Services:** split into "Offered now" and "Developing".
  - **Work With Me:** availability status, inquiry form with a private attachment.
  - **Contact:** both email addresses and social links.
- Light/dark mode that remembers your choice, with no flash on load. Mobile layouts were designed separately.
- Fonts are self-hosted (no Google requests). The admin bundle loads lazily and is never sent to public visitors.

**Admin CMS (`/admin`)**
- **Sign-in and accounts:** secure login and logout, password reset by email or CLI, change password, Admin/Editor roles, no public registration.
- **Dashboard:** content counts, visits, CV downloads, new inquiries, recent activity.
- **Content modules** (full create, edit, delete, publish/unpublish, feature, reorder, search and filters): projects, experience, education, skills and skill categories, events, blog, services, testimonials, social links, navigation, CV & documents.
- **Certificates:**
  - Paste a URL to detect the provider automatically. The registry covers 19 platforms and is editable by admins.
  - Duplicate detection, URL validation and a preview of the public card.
  - Image and PDF uploads, issue and expiry dates, credential ID, skills, categories.
  - An admin-only Verify action.
- **Settings:** profile and headline, rotating titles, CTAs, hero visual, homepage section order and visibility, pillars, About page, availability, SEO, footer.
- **Media library:**
  - Upload and validation (magic-byte check, SVG/HTML refused, images re-encoded to strip location data).
  - Alt text, folders and search.
  - **Replace** updates every page that uses the file.
  - Delete is blocked while the file is still in use.
- **Inquiries:** inbox with status (new, read, replied, archived), reply by email, private attachment download.
- **Analytics:** page views, daily visitors, CV downloads, form submissions, daily and monthly charts, top pages, traffic sources, popular projects and articles, inquiry categories, date filters.
- **Activity log:** sign-ins, failed sign-ins and every content change.
- **Truthfulness guard:** anything containing `EDIT ME` cannot be published.

## 3. Database

PostgreSQL 16, Prisma 7 (`prisma-client` generator with `@prisma/adapter-pg`). 23 models:

| Area | Models |
|---|---|
| Admin and security | User, Session, PasswordResetToken, AuditLog |
| Site configuration | SiteSetting, SocialLink, NavItem |
| Files | Media, Document |
| Content | Experience, Project, SkillCategory, Skill, Education, Event, BlogPost, Service, Testimonial |
| Certificates | CertificateCategory, CertificateProvider, Certificate |
| Visitors | Inquiry, AnalyticsEvent |

Enums: `Role`, `VerificationStatus`. Relations use cascade or set-null deletes. Indexes cover every public filter and sort.
The certificates table has every column in your brief, plus `courseName`, `verifiedAt`, `verifiedById` and `sortOrder`.

Migration: `server/prisma/migrations/20261105000000_init/migration.sql` (see section 6).

## 4. What was tested, and how

All results below were actually run in the build workspace (Node 22, PostgreSQL 16.15, Chrome).

| Check | Result |
|---|---|
| TypeScript, server and client (`strict`) | Pass, 0 errors |
| Server test suite (Vitest + Supertest, real PostgreSQL) | **68/68 passed** |
| Browser end-to-end, real UI through the production build (Playwright + Chrome) | **52/52 checks passed** on a freshly migrated and seeded database |
| Accessibility, axe-core WCAG 2.1 A/AA, 12 public pages × light/dark | **0 violations** (after fixing the 3 issue types it found) |
| Accessibility, 10 admin screens × light/dark | **0 violations** (after fixing the 6 issue types it found) |
| `npm audit`, all dependencies | **0 vulnerabilities** (Zod 3 → 4 and Vitest 3 → 5 upgraded to clear advisories) |
| Production-mode start | Refuses dev secrets. HSTS, CSP, Secure + HttpOnly + SameSite=Strict cookie confirmed. No stack traces leaked |
| Nginx config, `nginx -t` + live run over TLS (nginx 1.24) | HTTP/2, HTTP→HTTPS and www→apex redirects, 413 on bodies > 12 MB, gzip, login rate limit (429 after 10 failures) using the real client IP |
| Migration SQL applied with `psql` | 23 tables created. Seed runs twice without duplicating anything |

**Highlights of what the server tests cover:**
- Wrong password gives a generic message, and only a hash of the session token is stored.
- Requests without the CSRF token get a 403.
- Logout really ends the session. Reset tokens work only once.
- Editors are blocked from users, the provider registry and verification. You can't demote the last admin.
- A draft is private until published, then appears on the site, in search and on the homepage.
- `javascript:` URLs are rejected. An SQL-injection attempt is harmless.
- Scheduled articles stay hidden until their date.
- Certificates:
  - Coursera, Udemy and a custom provider all work, and a manually entered provider wins over detection.
  - Duplicates get a 409. A pasted URL is never marked Verified automatically.
  - Changing the URL removes Verified, and expired certificates can't be verified.
- Uploads: fake PNG and SVG files are rejected, path traversal is blocked, and replacing a file updates its references.
- The CV download serves the latest current version and is counted.
- Hire-form attachments are not publicly reachable.
- Honeypot and too-fast submissions are dropped.
- Analytics: no IP stored, bots and admin pages excluded.
- Sitemap and robots.txt list published content only.

**Highlights of the browser checks:**
- Every public page renders.
- No `EDIT ME` text is visible anywhere public.
- Filter, search and clear-filters all work.
- Contact form validation and sending work.
- No horizontal scroll on mobile (390px), and the mobile menu works.
- Dark mode persists after reload.
- Admin: login and wrong-password handling.
- Coursera URL detection fills the form, and the saved certificate appears publicly with the correct link and status.
- A CV uploaded through the media picker appears as the homepage button and downloads with the right file name.
- An availability edit appears on the Hire page.
- Inquiries can be read, all admin modules load, the publish guard works, and logout works.

**Bugs found and fixed during testing:**
1. Clearing filters left stale search text.
2. Public forms and the analytics beacon returned 403 while an admin was signed in: CSRF was over-scoped.
3. Site settings were cached for 60s, so admin edits looked delayed.
4. Placeholder text appeared on public pages.
5. Downloading a CV failed under dot-folder paths.
6. The CSP blocked in-page PDF previews.
7. A project without a cover had no social-preview image.
8. JavaScript wasn't gzipped by Nginx.
9. 9 accessibility issue types: contrast on the AI pillar and badges, unlabelled decorative SVGs, list markup, ARIA on status dots, hidden file inputs.

## 5. Remaining limitations (honest list)

| Item | Status | What to do |
|---|---|---|
| **Prisma CLI** (`generate`, `migrate deploy`, `migrate diff`) against the real engine | **Not run here.** The workspace blocks `binaries.prisma.sh` | Run the commands in README → *Prisma commands* on WSL2. The client was generated with Prisma's WASM path and every query was exercised by the 68 tests |
| Initial migration | Hand-written, checked with `psql` and by the tests, **not** produced by Prisma | Run `npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script` after `migrate deploy`. Empty output = match |
| Docker image build / `docker compose up` | **Not run.** No Docker daemon here | First `docker compose up -d --build` on your server. Compose YAML and shell scripts were syntax-checked |
| SMTP email (reset links, inquiry alerts) | Code written, **not tested**, because there is no mail server here | Set `SMTP_*`. Without it, use `npm run admin:reset-password` |
| Backup/restore scripts | Syntax-checked, **not run** (they need Docker) | Run once after deploying, and test a restore |
| Visual check on real devices / Safari / Firefox | Only headless Chrome tested | Open the site on your phone and in another browser |
| Certificate metadata auto-fill (title, date) | Not implemented by design: no scraping or login bypass. Detection uses the domain only | Type the title and date when adding a certificate |
| Real content | Several seeded drafts need your facts (see README → *Content you still need to add*) | Fill in via `/admin`. Drafts can't go live with `EDIT ME` inside |

## 6. Why some decisions differ from the brief

- **One app server** (Express serves the API *and* the built site) behind Nginx, instead of Nginx serving static files directly. This lets the server inject per-page titles, Open Graph tags and JSON-LD, so LinkedIn and WhatsApp previews work without JavaScript. Nginx still handles TLS, gzip and limits.
- **Prisma 7 with the pg driver adapter.** No native query engine at runtime, which gives a smaller image, and the client could be tested in a restricted environment.
- **Markdown editor with toolbar and live preview** rather than a WYSIWYG editor. It's safer (sanitized with DOMPurify), keeps articles portable, and avoids a heavy dependency.
- **Visitor uploads stored privately.** Attachments on the Hire form are never web-accessible, and only signed-in admins can download them.
