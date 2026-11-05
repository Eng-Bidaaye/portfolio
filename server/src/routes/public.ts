import fs from "node:fs";
import path from "node:path";
import { Router, type Request } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { config } from "../config.js";
import { prisma } from "../db.js";
import { ANALYTICS_TYPES, track } from "../lib/analytics.js";
import { ah, badRequest, clientIp, notFound, parse } from "../lib/http.js";
import { sendMail } from "../lib/mailer.js";
import { BLOG_CATEGORIES, ContactSchema, HireSchema, PROJECT_CATEGORIES } from "../lib/schemas.js";
import { memoryUpload, resolveStoredPath, storeFile } from "../lib/uploads.js";

const router = Router();

const formLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: config.isTest ? 1000 : 6,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many submissions. Please try again later." },
});
const trackLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: config.isTest ? 10000 : 60,
  standardHeaders: "draft-7",
  legacyHeaders: false,
});

/** Public scope for articles: published, or scheduled with a publish date that has passed. */
export const livePostWhere = () => ({ status: { in: ["published", "scheduled"] }, publishedAt: { lte: new Date() } });

/** Confidential projects never expose repository or live links, wherever they are listed. */
const publicProject = <T extends { isConfidential: boolean; githubUrl: string | null; liveUrl: string | null }>(p: T): T =>
  p.isConfidential ? { ...p, githubUrl: null, liveUrl: null } : p;

/** Expiry is evaluated at read time too, so a lapsed credential is never shown as current. */
const publicCertificate = <T extends { expiryDate: Date | null; verificationStatus: string }>(c: T, now = new Date()): T =>
  c.expiryDate && c.expiryDate < now ? { ...c, verificationStatus: "EXPIRED" } : c;

async function settingsMap() {
  const rows = await prisma.siteSetting.findMany();
  return Object.fromEntries(rows.map((r) => [r.key, r.value])) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any -- settings are JSON whose shape is validated when saved
}

// ───────────── Site-wide data ─────────────
router.get(
  "/site",
  ah(async (_req, res) => {
    const [s, nav, social, cv] = await Promise.all([
      settingsMap(),
      prisma.navItem.findMany({ where: { isVisible: true }, orderBy: { sortOrder: "asc" } }),
      prisma.socialLink.findMany({ where: { isPublished: true }, orderBy: { sortOrder: "asc" } }),
      prisma.document.findFirst({
        where: { kind: "cv", isCurrent: true, isPublished: true },
        select: { title: true, version: true, updatedAt: true },
      }),
    ]);
    res.set("Cache-Control", "no-cache"); // admin edits must show immediately
    res.json({
      profile: s.profile ?? null,
      homepage: s.homepage ?? null,
      pillars: s.pillars ?? null,
      availability: s.availability ?? null,
      seo: s.seo ?? null,
      footer: s.footer ?? null,
      nav: { header: nav.filter((n) => n.location === "header"), footer: nav.filter((n) => n.location === "footer") },
      social,
      cv,
    });
  }),
);

router.get(
  "/home",
  ah(async (_req, res) => {
    const [projects, experience, skillCategories, education, certificates, events, posts, services, testimonials] = await Promise.all([
      prisma.project.findMany({
        where: { isPublished: true, isFeatured: true },
        orderBy: [{ sortOrder: "asc" }, { projectDate: "desc" }],
        take: 6,
      }),
      prisma.experience.findMany({ where: { isPublished: true }, orderBy: [{ sortOrder: "asc" }, { startDate: "desc" }], take: 3 }),
      prisma.skillCategory.findMany({
        orderBy: { sortOrder: "asc" },
        include: { skills: { where: { isPublished: true }, orderBy: { sortOrder: "asc" } } },
      }),
      prisma.education.findMany({ where: { isPublished: true }, orderBy: [{ sortOrder: "asc" }, { startDate: "desc" }], take: 3 }),
      prisma.certificate.findMany({
        where: { isPublished: true, isFeatured: true },
        orderBy: [{ sortOrder: "asc" }, { issueDate: "desc" }],
        take: 6,
        include: { category: true },
        omit: { verifiedById: true },
      }),
      prisma.event.findMany({ where: { isPublished: true }, orderBy: { date: "desc" }, take: 3 }),
      prisma.blogPost.findMany({ where: livePostWhere(), orderBy: { publishedAt: "desc" }, take: 3, omit: { content: true } }),
      prisma.service.findMany({ where: { isPublished: true }, orderBy: { sortOrder: "asc" }, take: 6 }),
      prisma.testimonial.findMany({ where: { isPublished: true }, orderBy: { sortOrder: "asc" } }),
    ]);
    res.json({
      projects: projects.map(publicProject),
      experience,
      skillCategories: skillCategories.filter((c) => c.skills.length),
      education,
      certificates: certificates.map((c) => publicCertificate(c)),
      events,
      posts,
      services,
      testimonials,
    });
  }),
);

router.get(
  "/about",
  ah(async (_req, res) => res.json((await prisma.siteSetting.findUnique({ where: { key: "about" } }))?.value ?? null)),
);

// ───────────── Content lists ─────────────
router.get(
  "/experience",
  ah(async (_req, res) =>
    res.json(await prisma.experience.findMany({ where: { isPublished: true }, orderBy: [{ sortOrder: "asc" }, { startDate: "desc" }] })),
  ),
);

const ProjectQuery = z.object({
  category: z.enum(PROJECT_CATEGORIES).optional().catch(undefined),
  search: z.string().trim().max(100).optional(),
  sort: z.enum(["recent", "oldest", "title", "featured"]).default("featured").catch("featured"),
});

router.get(
  "/projects",
  ah(async (req, res) => {
    const q = parse(ProjectQuery, req.query);
    const orderBy =
      q.sort === "recent"
        ? [{ projectDate: "desc" as const }]
        : q.sort === "oldest"
          ? [{ projectDate: "asc" as const }]
          : q.sort === "title"
            ? [{ title: "asc" as const }]
            : [{ isFeatured: "desc" as const }, { sortOrder: "asc" as const }, { projectDate: "desc" as const }];
    const items = await prisma.project.findMany({
      where: {
        isPublished: true,
        category: q.category,
        ...(q.search
          ? {
              OR: [
                { title: { contains: q.search, mode: "insensitive" } },
                { summary: { contains: q.search, mode: "insensitive" } },
                { technologies: { has: q.search } },
              ],
            }
          : {}),
      },
      orderBy,
    });
    const categories = await prisma.project.groupBy({ by: ["category"], where: { isPublished: true }, _count: { _all: true } });
    res.json({ items: items.map(publicProject), categories: categories.map((c) => ({ name: c.category, count: c._count._all })) });
  }),
);

router.get(
  "/projects/:slug",
  ah(async (req, res) => {
    const p = await prisma.project.findFirst({ where: { slug: String(req.params.slug), isPublished: true } });
    if (!p) throw notFound("Project not found");
    await prisma.project.update({ where: { id: p.id }, data: { views: { increment: 1 } } });
    const related = await prisma.project.findMany({
      where: { isPublished: true, NOT: { id: p.id }, OR: [{ category: p.category }, { technologies: { hasSome: p.technologies } }] },
      take: 3,
      orderBy: { isFeatured: "desc" },
    });
    const experience = await prisma.experience.findMany({
      where: { isPublished: true, relatedProjects: { has: p.slug } },
      select: { id: true, position: true, organization: true },
    });
    res.json({ project: publicProject(p), related: related.map(publicProject), experience });
  }),
);

router.get(
  "/skills",
  ah(async (_req, res) =>
    res.json(
      (
        await prisma.skillCategory.findMany({
          orderBy: { sortOrder: "asc" },
          include: { skills: { where: { isPublished: true }, orderBy: { sortOrder: "asc" } } },
        })
      ).filter((c) => c.skills.length),
    ),
  ),
);

router.get(
  "/education",
  ah(async (_req, res) =>
    res.json(await prisma.education.findMany({ where: { isPublished: true }, orderBy: [{ sortOrder: "asc" }, { startDate: "desc" }] })),
  ),
);

router.get(
  "/certificates",
  ah(async (req, res) => {
    const q = parse(z.object({ category: z.string().max(80).optional(), search: z.string().trim().max(100).optional() }), req.query);
    const items = await prisma.certificate.findMany({
      where: {
        isPublished: true,
        ...(q.category ? { category: { slug: q.category } } : {}),
        ...(q.search
          ? {
              OR: [
                { title: { contains: q.search, mode: "insensitive" } },
                { issuer: { contains: q.search, mode: "insensitive" } },
                { provider: { contains: q.search, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      orderBy: [{ isFeatured: "desc" }, { sortOrder: "asc" }, { issueDate: "desc" }],
      include: { category: { select: { name: true, slug: true } } },
      omit: { verifiedById: true },
    });
    const categories = await prisma.certificateCategory.findMany({
      orderBy: { sortOrder: "asc" },
      include: { _count: { select: { certificates: { where: { isPublished: true } } } } },
    });
    res.json({
      items: items.map((c) => publicCertificate(c)),
      categories: categories.map((c) => ({ name: c.name, slug: c.slug, count: c._count.certificates })),
    });
  }),
);

router.get(
  "/events",
  ah(async (_req, res) =>
    res.json(await prisma.event.findMany({ where: { isPublished: true }, orderBy: [{ status: "desc" }, { date: "desc" }] })),
  ),
);

router.get(
  "/events/:slug",
  ah(async (req, res) => {
    const e = await prisma.event.findFirst({ where: { slug: String(req.params.slug), isPublished: true } });
    if (!e) throw notFound("Event not found");
    const projects = e.relatedProjects.length
      ? await prisma.project.findMany({
          where: { slug: { in: e.relatedProjects }, isPublished: true },
          select: { slug: true, title: true, category: true },
        })
      : [];
    res.json({ event: e, projects });
  }),
);

const PostQuery = z.object({
  category: z.enum(BLOG_CATEGORIES).optional().catch(undefined),
  tag: z.string().max(40).optional(),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1).catch(1),
});

router.get(
  "/posts",
  ah(async (req, res) => {
    const q = parse(PostQuery, req.query);
    const pageSize = 9;
    const where = {
      ...livePostWhere(),
      category: q.category,
      ...(q.tag ? { tags: { has: q.tag } } : {}),
      ...(q.search
        ? {
            OR: [
              { title: { contains: q.search, mode: "insensitive" as const } },
              { excerpt: { contains: q.search, mode: "insensitive" as const } },
              { content: { contains: q.search, mode: "insensitive" as const } },
            ],
          }
        : {}),
    };
    const [items, total, cats] = await Promise.all([
      prisma.blogPost.findMany({
        where,
        orderBy: { publishedAt: "desc" },
        skip: (q.page - 1) * pageSize,
        take: pageSize,
        omit: { content: true },
      }),
      prisma.blogPost.count({ where }),
      prisma.blogPost.groupBy({ by: ["category"], where: livePostWhere(), _count: { _all: true } }),
    ]);
    res.json({ items, total, page: q.page, pageSize, categories: cats.map((c) => ({ name: c.category, count: c._count._all })) });
  }),
);

router.get(
  "/posts/:slug",
  ah(async (req, res) => {
    const post = await prisma.blogPost.findFirst({ where: { slug: String(req.params.slug), ...livePostWhere() } });
    if (!post) throw notFound("Article not found");
    await prisma.blogPost.update({ where: { id: post.id }, data: { views: { increment: 1 } } });
    const related = await prisma.blogPost.findMany({
      where: { ...livePostWhere(), NOT: { id: post.id }, OR: [{ category: post.category }, { tags: { hasSome: post.tags } }] },
      orderBy: { publishedAt: "desc" },
      take: 3,
      omit: { content: true },
    });
    res.json({ post, related });
  }),
);

router.get(
  "/services",
  ah(async (_req, res) => res.json(await prisma.service.findMany({ where: { isPublished: true }, orderBy: { sortOrder: "asc" } }))),
);
router.get(
  "/testimonials",
  ah(async (_req, res) => res.json(await prisma.testimonial.findMany({ where: { isPublished: true }, orderBy: { sortOrder: "asc" } }))),
);

// ───────────── Forms ─────────────
const MIN_FILL_MS = 2500; // bots submit instantly

function spamCheck(d: { website?: string; startedAt?: number }) {
  if (d.website) return true;
  if (d.startedAt && Date.now() - d.startedAt < MIN_FILL_MS) return true;
  return false;
}

async function notify(req: Request, subject: string, body: string) {
  if (config.NOTIFY_EMAIL)
    await sendMail(config.NOTIFY_EMAIL, subject, `${body}\n\nReview it in the admin dashboard: ${config.APP_URL}/admin/inquiries`);
  void req;
}

router.post(
  "/contact",
  formLimiter,
  ah(async (req, res) => {
    const d = parse(ContactSchema, req.body);
    if (spamCheck(d)) return res.status(202).json({ ok: true }); // silently drop, don't teach bots
    const inq = await prisma.inquiry.create({
      data: { type: "contact", name: d.name, email: d.email, subject: d.subject, message: d.message, ip: clientIp(req) },
    });
    await track(req, "contact_submit", { path: "/contact" }).catch(() => undefined);
    await notify(req, `New contact message from ${d.name}`, `${d.name} <${d.email}>\n${d.subject ?? ""}\n\n${d.message}`);
    res.status(201).json({ ok: true, id: inq.id });
  }),
);

router.post(
  "/hire",
  formLimiter,
  memoryUpload(5 * 1024 * 1024, 1).single("attachment"),
  ah(async (req, res) => {
    const d = parse(HireSchema, req.body);
    if (spamCheck(d)) return res.status(202).json({ ok: true });
    let attachment: string | null = null;
    if (req.file) {
      // Visitor uploads are stored privately and only downloadable by signed-in admins.
      const s = await storeFile(req.file, { folder: "inquiries", allow: ["pdf", "docx", "image"], visibility: "private" });
      attachment = s.url;
    }
    const inq = await prisma.inquiry.create({
      data: {
        type: "hire",
        name: d.name,
        email: d.email,
        organization: d.organization,
        category: d.category,
        projectTitle: d.projectTitle,
        budget: d.budget,
        timeline: d.timeline,
        message: d.message,
        attachment,
        ip: clientIp(req),
      },
    });
    await track(req, "contact_submit", { path: "/hire", meta: { category: d.category } }).catch(() => undefined);
    await notify(
      req,
      `New work inquiry: ${d.category}`,
      `${d.name} <${d.email}> ${d.organization ?? ""}\n${d.projectTitle ?? ""}\n\n${d.message}`,
    );
    res.status(201).json({ ok: true, id: inq.id });
  }),
);

// ───────────── Analytics beacon & CV ─────────────
router.post(
  "/track",
  trackLimiter,
  ah(async (req, res) => {
    const d = parse(
      z.object({
        type: z.enum(ANALYTICS_TYPES).default("pageview"),
        path: z.string().max(300).regex(/^\//),
        referrer: z.string().max(500).optional(),
      }),
      req.body,
    );
    if (d.type === "cv_download" || d.type === "contact_submit") throw badRequest("Recorded server-side");
    if (d.path.startsWith("/admin")) return res.status(204).end(); // never track the dashboard
    await track(req, d.type, { path: d.path, referrer: d.referrer });
    res.status(204).end();
  }),
);

router.get(
  "/cv",
  ah(async (req, res) => {
    const cv = await prisma.document.findFirst({ where: { kind: "cv", isCurrent: true, isPublished: true } });
    if (!cv) throw notFound("CV is not available yet");
    await track(req, "cv_download", { path: "/cv", meta: { version: cv.version } }).catch(() => undefined);
    if (/^https?:\/\//.test(cv.fileUrl)) return res.redirect(302, cv.fileUrl);
    const p = resolveStoredPath(cv.fileUrl);
    if (!p || !fs.existsSync(p)) throw notFound("CV file missing");
    const name = `Aweis-Ahmed-Sabrie-CV${cv.version ? `-${cv.version.replace(/[^\w.-]/g, "")}` : ""}${path.extname(p)}`;
    res.setHeader("Cache-Control", "no-store");
    res.download(p, name, { dotfiles: "allow" }); // path is server-resolved and traversal-checked
  }),
);

export default router;
