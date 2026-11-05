import fs from "node:fs";
import path from "node:path";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../db.js";
import { audit } from "../../lib/audit.js";
import { detectProvider } from "../../lib/certificates.js";
import { ah, badRequest, conflict, forbidden, notFound, parse } from "../../lib/http.js";
import { SETTINGS_SCHEMAS, SETTING_KEYS, type SettingKey } from "../../lib/schemas.js";
import { hashPassword, PASSWORD_MESSAGE, PASSWORD_RULE } from "../../lib/security.js";
import { memoryUpload, removeStoredFile, resolveStoredPath, storeFile, type FileKind } from "../../lib/uploads.js";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { findDuplicateCertificate, loadProviderRegistry } from "../../resources.js";
import crud from "./crud.js";

const router = Router();
router.use(requireAuth);

// ───────────── Overview ─────────────
router.get(
  "/overview",
  ah(async (_req, res) => {
    const since30 = new Date(Date.now() - 30 * 86400_000);
    const [
      projects,
      publishedProjects,
      certificates,
      experience,
      events,
      publishedPosts,
      inquiries,
      newInquiries,
      visits30,
      cvDownloads,
      recentActivity,
      recentInquiries,
    ] = await Promise.all([
      prisma.project.count(),
      prisma.project.count({ where: { isPublished: true } }),
      prisma.certificate.count(),
      prisma.experience.count(),
      prisma.event.count(),
      prisma.blogPost.count({ where: { status: { in: ["published", "scheduled"] }, publishedAt: { lte: new Date() } } }),
      prisma.inquiry.count(),
      prisma.inquiry.count({ where: { status: "new" } }),
      prisma.analyticsEvent.count({ where: { type: "pageview", createdAt: { gte: since30 } } }),
      prisma.analyticsEvent.count({ where: { type: "cv_download" } }),
      prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 12, include: { user: { select: { name: true } } } }),
      prisma.inquiry.findMany({
        orderBy: { createdAt: "desc" },
        take: 5,
        select: { id: true, name: true, type: true, category: true, status: true, createdAt: true },
      }),
    ]);
    const uniqueVisitors30 = (
      await prisma.analyticsEvent.groupBy({ by: ["visitorHash"], where: { type: "pageview", createdAt: { gte: since30 } } })
    ).length;
    res.json({
      counts: {
        projects,
        publishedProjects,
        certificates,
        experience,
        events,
        publishedPosts,
        inquiries,
        newInquiries,
        visits30,
        uniqueVisitors30,
        cvDownloads,
      },
      recentActivity,
      recentInquiries,
    });
  }),
);

router.get(
  "/audit",
  requireRole("ADMIN"),
  ah(async (req, res) => {
    const take = Math.min(Number(req.query.take) || 100, 500);
    res.json(
      await prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take, include: { user: { select: { name: true, email: true } } } }),
    );
  }),
);

// ───────────── Settings (singletons) ─────────────
router.get(
  "/settings",
  ah(async (_req, res) => {
    const rows = await prisma.siteSetting.findMany();
    res.json(Object.fromEntries(rows.map((r) => [r.key, r.value])));
  }),
);

router.put(
  "/settings/:key",
  ah(async (req, res) => {
    const key = String(req.params.key) as SettingKey;
    if (!SETTING_KEYS.includes(key)) throw notFound("Unknown setting");
    const value = parse(SETTINGS_SCHEMAS[key], req.body);
    const row = await prisma.siteSetting.upsert({ where: { key }, create: { key, value }, update: { value } });
    await audit(req, "update", "Settings", key, key);
    res.json(row.value);
  }),
);

// ───────────── Certificates: URL detection & verification ─────────────
router.post(
  "/certificates/detect",
  ah(async (req, res) => {
    const { url, credentialId, issuer, excludeId } = parse(
      z.object({
        url: z.string().max(2048),
        credentialId: z.string().max(200).optional(),
        issuer: z.string().max(200).optional(),
        excludeId: z.string().max(40).optional(),
      }),
      req.body,
    );
    const result = detectProvider(url, await loadProviderRegistry());
    const duplicate = result.valid
      ? await findDuplicateCertificate({ credentialUrl: result.normalizedUrl, credentialId, issuer }, excludeId)
      : null;
    // Also check the raw URL (stored values are kept exactly as entered)
    const dupRaw = !duplicate && result.valid ? await findDuplicateCertificate({ credentialUrl: url.trim() }, excludeId) : null;
    res.json({ ...result, duplicate: duplicate ?? dupRaw });
  }),
);

router.post(
  "/certificates/:id/verify",
  requireRole("ADMIN"),
  ah(async (req, res) => {
    const { verified } = parse(z.object({ verified: z.boolean() }), req.body);
    const c = await prisma.certificate.findUnique({ where: { id: String(req.params.id) } });
    if (!c) throw notFound();
    if (verified && c.expiryDate && c.expiryDate < new Date()) throw badRequest("Expired certificates cannot be marked verified.");
    const updated = await prisma.certificate.update({
      where: { id: c.id },
      data: verified
        ? { verificationStatus: "VERIFIED", verifiedAt: new Date(), verifiedById: req.user!.id }
        : { verificationStatus: c.credentialUrl || c.verificationUrl ? "LINK_AVAILABLE" : "NO_LINK", verifiedAt: null, verifiedById: null },
    });
    await audit(req, verified ? "verify" : "unverify", "Certificate", c.id, c.title);
    res.json(updated);
  }),
);

// ───────────── Media library ─────────────
const MEDIA_FOLDERS = ["general", "profile", "projects", "certificates", "events", "blog", "documents", "logos", "seo"];

router.get(
  "/media",
  ah(async (req, res) => {
    const folder = typeof req.query.folder === "string" && req.query.folder ? req.query.folder : undefined;
    const search = typeof req.query.search === "string" ? req.query.search.slice(0, 100) : undefined;
    const type =
      req.query.type === "image" ? { startsWith: "image/" } : req.query.type === "document" ? { not: { startsWith: "image/" } } : undefined;
    res.json(
      await prisma.media.findMany({
        where: { folder, mimeType: type, originalName: search ? { contains: search, mode: "insensitive" } : undefined },
        orderBy: { createdAt: "desc" },
        take: 500,
      }),
    );
  }),
);

router.post(
  "/media",
  memoryUpload().array("files", 10),
  ah(async (req, res) => {
    const files = (req.files as Express.Multer.File[]) ?? [];
    if (!files.length) throw badRequest("No files uploaded");
    const folder = MEDIA_FOLDERS.includes(String(req.body.folder)) ? String(req.body.folder) : "general";
    const allow: FileKind[] = ["image", "pdf", "docx"];
    const saved = [];
    for (const f of files) {
      const s = await storeFile(f, { folder, allow });
      saved.push(
        await prisma.media.create({
          data: {
            filename: s.filename,
            originalName: s.originalName,
            mimeType: s.mimeType,
            size: s.size,
            width: s.width,
            height: s.height,
            url: s.url,
            folder,
          },
        }),
      );
    }
    await audit(req, "upload", "Media", null, saved.map((s) => s.originalName).join(", "));
    res.status(201).json(saved);
  }),
);

router.patch(
  "/media/:id",
  ah(async (req, res) => {
    const { altText, folder } = parse(
      z.object({ altText: z.string().max(300).nullable().optional(), folder: z.enum(MEDIA_FOLDERS as [string, ...string[]]).optional() }),
      req.body,
    );
    res.json(await prisma.media.update({ where: { id: String(req.params.id) }, data: { altText, folder } }));
  }),
);

/** Replace keeps the same media id but stores a new file; references to the old URL are updated. */
router.post(
  "/media/:id/replace",
  memoryUpload().single("file"),
  ah(async (req, res) => {
    const m = await prisma.media.findUnique({ where: { id: String(req.params.id) } });
    if (!m) throw notFound();
    if (!req.file) throw badRequest("No file uploaded");
    const s = await storeFile(req.file, { folder: m.folder, allow: ["image", "pdf", "docx"] });
    const updated = await prisma.media.update({
      where: { id: m.id },
      data: {
        filename: s.filename,
        originalName: s.originalName,
        mimeType: s.mimeType,
        size: s.size,
        width: s.width ?? null,
        height: s.height ?? null,
        url: s.url,
      },
    });
    await replaceMediaReferences(m.url, s.url);
    await removeStoredFile(m.url);
    await audit(req, "replace", "Media", m.id, s.originalName);
    res.json(updated);
  }),
);

router.delete(
  "/media/:id",
  ah(async (req, res) => {
    const m = await prisma.media.findUnique({ where: { id: String(req.params.id) } });
    if (!m) throw notFound();
    const usage = await findMediaUsage(m.url);
    if (usage.length && req.query.force !== "1") throw conflict("This file is still used on the site.", { usage });
    await prisma.media.delete({ where: { id: m.id } });
    await removeStoredFile(m.url);
    await audit(req, "delete", "Media", m.id, m.originalName);
    res.status(204).end();
  }),
);

router.get(
  "/media/:id/usage",
  ah(async (req, res) => {
    const m = await prisma.media.findUnique({ where: { id: String(req.params.id) } });
    if (!m) throw notFound();
    res.json(await findMediaUsage(m.url));
  }),
);

// Columns that can hold a media URL (single value or array).
const MEDIA_COLUMNS: { table: string; label: string; single: string[]; arrays: string[] }[] = [
  { table: "Project", label: "Project", single: ["coverImage"], arrays: ["gallery"] },
  { table: "Experience", label: "Experience", single: ["logoUrl"], arrays: [] },
  { table: "Education", label: "Education", single: [], arrays: ["documents"] },
  { table: "Certificate", label: "Certificate", single: ["certificateImage", "certificatePdf"], arrays: [] },
  { table: "Event", label: "Event", single: [], arrays: ["images", "presentations", "certificates", "documents"] },
  { table: "BlogPost", label: "Article", single: ["coverImage"], arrays: [] },
  { table: "Testimonial", label: "Testimonial", single: ["avatarUrl"], arrays: [] },
  { table: "Document", label: "Document", single: ["fileUrl"], arrays: [] },
  { table: "CertificateProvider", label: "Provider", single: ["logoUrl"], arrays: [] },
];

async function findMediaUsage(url: string) {
  const usage: { type: string; id: string }[] = [];
  for (const t of MEDIA_COLUMNS) {
    const conds = [...t.single.map((c) => `"${c}" = $1`), ...t.arrays.map((c) => `$1 = ANY("${c}")`)];
    if (!conds.length) continue;
    const rows = await prisma.$queryRawUnsafe<{ id: string }[]>(`SELECT id FROM "${t.table}" WHERE ${conds.join(" OR ")}`, url);
    usage.push(...rows.map((r) => ({ type: t.label, id: r.id })));
  }
  const settings = await prisma.$queryRawUnsafe<{ key: string }[]>(
    `SELECT key FROM "SiteSetting" WHERE value::text LIKE '%' || $1 || '%'`,
    url,
  );
  usage.push(...settings.map((s) => ({ type: "Settings", id: s.key })));
  const posts = await prisma.$queryRawUnsafe<{ id: string }[]>(`SELECT id FROM "BlogPost" WHERE content LIKE '%' || $1 || '%'`, url);
  usage.push(...posts.map((p) => ({ type: "Article body", id: p.id })));
  return usage;
}

async function replaceMediaReferences(oldUrl: string, newUrl: string) {
  // Table/column names come from the constant list above (never user input); values are parameterized.
  for (const t of MEDIA_COLUMNS) {
    for (const c of t.single) await prisma.$executeRawUnsafe(`UPDATE "${t.table}" SET "${c}" = $2 WHERE "${c}" = $1`, oldUrl, newUrl);
    for (const c of t.arrays)
      await prisma.$executeRawUnsafe(
        `UPDATE "${t.table}" SET "${c}" = array_replace("${c}", $1, $2) WHERE $1 = ANY("${c}")`,
        oldUrl,
        newUrl,
      );
  }
  await prisma.$executeRawUnsafe(
    `UPDATE "SiteSetting" SET value = replace(value::text, $1, $2)::jsonb, "updatedAt" = now() WHERE value::text LIKE '%' || $1 || '%'`,
    oldUrl,
    newUrl,
  );
  await prisma.$executeRawUnsafe(
    `UPDATE "BlogPost" SET content = replace(content, $1, $2) WHERE content LIKE '%' || $1 || '%'`,
    oldUrl,
    newUrl,
  );
}

// ───────────── Inquiry attachments (private files) ─────────────
router.get(
  "/inquiries/:id/attachment",
  ah(async (req, res) => {
    const inq = await prisma.inquiry.findUnique({ where: { id: String(req.params.id) } });
    if (!inq?.attachment) throw notFound("No attachment");
    const p = resolveStoredPath(inq.attachment);
    if (!p || !fs.existsSync(p)) throw notFound("File missing");
    res.setHeader("Content-Disposition", `attachment; filename="inquiry-${inq.id}${path.extname(p)}"`);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.sendFile(p, { dotfiles: "allow" }); // path is server-resolved and traversal-checked
  }),
);

// ───────────── Users & roles (ADMIN only) ─────────────
const UserCreate = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().toLowerCase().email().max(200),
  role: z.enum(["ADMIN", "EDITOR"]),
  password: z.string().regex(PASSWORD_RULE, PASSWORD_MESSAGE),
});
const UserUpdate = z.object({
  name: z.string().trim().min(1).max(120),
  role: z.enum(["ADMIN", "EDITOR"]),
  isActive: z.boolean(),
  password: z.preprocess((v) => (v === "" ? undefined : v), z.string().regex(PASSWORD_RULE, PASSWORD_MESSAGE).optional()),
});
const userSelect = { id: true, name: true, email: true, role: true, isActive: true, lastLoginAt: true, createdAt: true };

router.get(
  "/users",
  requireRole("ADMIN"),
  ah(async (_req, res) => res.json(await prisma.user.findMany({ select: userSelect, orderBy: { createdAt: "asc" } }))),
);

router.post(
  "/users",
  requireRole("ADMIN"),
  ah(async (req, res) => {
    const d = parse(UserCreate, req.body);
    const u = await prisma.user.create({
      data: { name: d.name, email: d.email, role: d.role, passwordHash: await hashPassword(d.password) },
      select: userSelect,
    });
    await audit(req, "create", "User", u.id, u.email);
    res.status(201).json(u);
  }),
);

router.put(
  "/users/:id",
  requireRole("ADMIN"),
  ah(async (req, res) => {
    const d = parse(UserUpdate, req.body);
    const target = await prisma.user.findUnique({ where: { id: String(req.params.id) } });
    if (!target) throw notFound();
    if (target.id === req.user!.id && (d.role !== "ADMIN" || !d.isActive))
      throw forbidden("You cannot demote or deactivate your own account.");
    if (target.role === "ADMIN" && (d.role !== "ADMIN" || !d.isActive)) {
      const admins = await prisma.user.count({ where: { role: "ADMIN", isActive: true } });
      if (admins <= 1) throw forbidden("At least one active admin is required.");
    }
    const u = await prisma.user.update({
      where: { id: target.id },
      data: { name: d.name, role: d.role, isActive: d.isActive, ...(d.password ? { passwordHash: await hashPassword(d.password) } : {}) },
      select: userSelect,
    });
    if (d.password || !d.isActive) await prisma.session.deleteMany({ where: { userId: u.id, NOT: { id: req.sessionId } } });
    await audit(req, "update", "User", u.id, u.email);
    res.json(u);
  }),
);

router.delete(
  "/users/:id",
  requireRole("ADMIN"),
  ah(async (req, res) => {
    if (req.params.id === req.user!.id) throw forbidden("You cannot delete your own account.");
    const target = await prisma.user.findUnique({ where: { id: String(req.params.id) } });
    if (!target) throw notFound();
    if (target.role === "ADMIN" && (await prisma.user.count({ where: { role: "ADMIN", isActive: true } })) <= 1)
      throw forbidden("At least one active admin is required.");
    await prisma.user.delete({ where: { id: target.id } });
    await audit(req, "delete", "User", target.id, target.email);
    res.status(204).end();
  }),
);

// ───────────── Analytics ─────────────
router.get(
  "/analytics",
  ah(async (req, res) => {
    const q = parse(z.object({ from: z.coerce.date().optional(), to: z.coerce.date().optional() }), req.query);
    const to = q.to ?? new Date();
    const from = q.from ?? new Date(to.getTime() - 30 * 86400_000);
    if (from > to) throw badRequest("'from' must be before 'to'");
    const range = { gte: from, lte: to };

    const [byType, daily, topPages, refs, inquiryCats, monthly] = await Promise.all([
      prisma.analyticsEvent.groupBy({ by: ["type"], where: { createdAt: range }, _count: { _all: true } }),
      prisma.$queryRaw<{ day: Date; views: bigint; visitors: bigint }[]>`
        SELECT date_trunc('day', "createdAt") AS day, count(*) AS views, count(DISTINCT "visitorHash") AS visitors
        FROM "AnalyticsEvent" WHERE type = 'pageview' AND "createdAt" BETWEEN ${from} AND ${to}
        GROUP BY 1 ORDER BY 1`,
      prisma.analyticsEvent.groupBy({
        by: ["path"],
        where: { type: "pageview", createdAt: range },
        _count: { _all: true },
        orderBy: { _count: { path: "desc" } },
        take: 15,
      }),
      prisma.analyticsEvent.groupBy({
        by: ["refDomain"],
        where: { type: "pageview", createdAt: range },
        _count: { _all: true },
        orderBy: { _count: { refDomain: "desc" } },
        take: 10,
      }),
      prisma.inquiry.groupBy({ by: ["category"], where: { createdAt: range }, _count: { _all: true } }),
      prisma.$queryRaw<{ month: Date; views: bigint; visitors: bigint }[]>`
        SELECT date_trunc('month', "createdAt") AS month, count(*) AS views, count(DISTINCT "visitorHash") AS visitors
        FROM "AnalyticsEvent" WHERE type = 'pageview' AND "createdAt" > now() - interval '12 months'
        GROUP BY 1 ORDER BY 1`,
    ]);
    const visitors = (await prisma.analyticsEvent.groupBy({ by: ["visitorHash"], where: { type: "pageview", createdAt: range } })).length;
    const [popularProjects, popularPosts] = await Promise.all([
      prisma.project.findMany({
        where: { isPublished: true },
        orderBy: { views: "desc" },
        take: 5,
        select: { title: true, slug: true, views: true },
      }),
      prisma.blogPost.findMany({
        where: { status: { in: ["published", "scheduled"] } },
        orderBy: { views: "desc" },
        take: 5,
        select: { title: true, slug: true, views: true },
      }),
    ]);
    const count = (t: string) => byType.find((b) => b.type === t)?._count._all ?? 0;
    res.json({
      range: { from, to },
      summary: { pageviews: count("pageview"), visitors, cvDownloads: count("cv_download"), contactSubmissions: count("contact_submit") },
      daily: daily.map((d) => ({ day: d.day, views: Number(d.views), visitors: Number(d.visitors) })),
      monthly: monthly.map((d) => ({ month: d.month, views: Number(d.views), visitors: Number(d.visitors) })),
      topPages: topPages.map((p) => ({ path: p.path, views: p._count._all })),
      trafficSources: refs.map((r) => ({ source: r.refDomain ?? "Direct / unknown", views: r._count._all })),
      inquiryCategories: inquiryCats.map((c) => ({ category: c.category ?? "General contact", count: c._count._all })),
      popularProjects,
      popularPosts,
    });
  }),
);

// ───────────── Generic CRUD (must be last) ─────────────
router.use("/r", crud);

export default router;
