import fs from "node:fs";
import path from "node:path";
import { Router, type Request } from "express";
import { config } from "../config.js";
import { prisma } from "../db.js";
import { ah } from "../lib/http.js";
import { livePostWhere } from "./public.js";

const router = Router();

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

async function siteBase(req: Request): Promise<string> {
  const seo = (await prisma.siteSetting.findUnique({ where: { key: "seo" } }))?.value as { siteUrl?: string } | undefined;
  if (seo?.siteUrl) return seo.siteUrl.replace(/\/$/, "");
  return `${req.protocol}://${req.get("host")}`;
}

router.get(
  "/robots.txt",
  ah(async (req, res) => {
    const base = await siteBase(req);
    res.type("text/plain").send(`User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\n\nSitemap: ${base}/sitemap.xml\n`);
  }),
);

router.get(
  "/sitemap.xml",
  ah(async (req, res) => {
    const base = await siteBase(req);
    const staticPaths = [
      "/",
      "/about",
      "/experience",
      "/projects",
      "/skills",
      "/certifications",
      "/education",
      "/events",
      "/blog",
      "/services",
      "/hire",
      "/contact",
    ];
    const [projects, posts, events] = await Promise.all([
      prisma.project.findMany({ where: { isPublished: true }, select: { slug: true, updatedAt: true } }),
      prisma.blogPost.findMany({ where: livePostWhere(), select: { slug: true, updatedAt: true } }),
      prisma.event.findMany({ where: { isPublished: true }, select: { slug: true, updatedAt: true } }),
    ]);
    const urls = [
      ...staticPaths.map((p) => ({ loc: `${base}${p}`, lastmod: null as Date | null })),
      ...projects.map((p) => ({ loc: `${base}/projects/${p.slug}`, lastmod: p.updatedAt })),
      ...posts.map((p) => ({ loc: `${base}/blog/${p.slug}`, lastmod: p.updatedAt })),
      ...events.map((e) => ({ loc: `${base}/events/${e.slug}`, lastmod: e.updatedAt })),
    ];
    const body = urls
      .map((u) => `  <url><loc>${esc(u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod.toISOString().slice(0, 10)}</lastmod>` : ""}</url>`)
      .join("\n");
    res
      .type("application/xml")
      .send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`);
  }),
);

// ───────────── SPA with server-side meta tags ─────────────
const PAGE_TITLES: Record<string, string> = {
  "/about": "About",
  "/experience": "Professional Experience",
  "/projects": "Projects",
  "/skills": "Skills & Technology",
  "/certifications": "Certifications",
  "/education": "Education",
  "/events": "Events & Activities",
  "/blog": "Blog & Insights",
  "/services": "Services",
  "/hire": "Work With Me",
  "/contact": "Contact",
};

type Meta = { title: string; description: string; image?: string | null; type?: string; jsonLd?: object };

async function metaFor(req: Request): Promise<Meta & { base: string; canonical: string }> {
  const rows = await prisma.siteSetting.findMany({ where: { key: { in: ["seo", "profile"] } } });
  const s = Object.fromEntries(rows.map((r) => [r.key, r.value])) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any -- settings are JSON whose shape is validated when saved
  const seo = s.seo ?? {};
  const profile = s.profile ?? {};
  const base = await siteBase(req);
  const tpl = (t: string) => (seo.titleTemplate ?? "%s | BIDAAYE").replace("%s", () => t);
  const p = req.path.replace(/\/+$/, "") || "/";
  const defaultImage = seo.ogImage ?? profile.photoUrl ?? null;
  let meta: Meta = {
    title: seo.defaultTitle ?? "Aweis Ahmed Sabrie — BIDAAYE",
    description: seo.description ?? "",
    image: defaultImage,
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "Person",
      name: profile.fullName ?? "Aweis Ahmed Sabrie",
      alternateName: [profile.brandName, profile.brandIdentity].filter(Boolean),
      jobTitle: profile.headline,
      url: base,
      image: profile.photoUrl ? (/^https?:/.test(profile.photoUrl) ? profile.photoUrl : `${base}${profile.photoUrl}`) : undefined,
      address: profile.location ? { "@type": "PostalAddress", addressLocality: profile.location } : undefined,
      sameAs: (await prisma.socialLink.findMany({ where: { isPublished: true, url: { startsWith: "http" } }, select: { url: true } })).map(
        (x) => x.url,
      ),
    },
  };

  const m = p.match(/^\/(projects|blog|events)\/([a-z0-9-]+)$/);
  if (m) {
    const [, kind, slug] = m;
    if (kind === "projects") {
      const x = await prisma.project.findFirst({ where: { slug, isPublished: true } });
      if (x) meta = { title: tpl(x.title), description: x.summary, image: x.coverImage ?? defaultImage, type: "article" };
    } else if (kind === "blog") {
      const x = await prisma.blogPost.findFirst({ where: { slug, ...livePostWhere() } });
      if (x)
        meta = {
          title: tpl(x.seoTitle || x.title),
          description: x.seoDescription || x.excerpt || "",
          image: x.coverImage ?? defaultImage,
          type: "article",
          jsonLd: {
            "@context": "https://schema.org",
            "@type": "BlogPosting",
            headline: x.title,
            datePublished: x.publishedAt,
            dateModified: x.updatedAt,
            author: { "@type": "Person", name: profile.fullName },
          },
        };
    } else {
      const x = await prisma.event.findFirst({ where: { slug, isPublished: true } });
      if (x)
        meta = {
          title: tpl(x.title),
          description: (x.description ?? "").slice(0, 160),
          image: x.images[0] ?? defaultImage,
          type: "article",
        };
    }
  } else if (PAGE_TITLES[p]) {
    meta = { ...meta, title: tpl(PAGE_TITLES[p]) };
  }
  return { ...meta, base, canonical: `${base}${p === "/" ? "/" : p}` };
}

function renderMeta(m: Awaited<ReturnType<typeof metaFor>>): string {
  const img = m.image ? (m.image.startsWith("http") ? m.image : `${m.base}${m.image}`) : null;
  const tags = [
    `<title>${esc(m.title)}</title>`,
    `<meta name="description" content="${esc(m.description)}" />`,
    `<link rel="canonical" href="${esc(m.canonical)}" />`,
    `<meta property="og:title" content="${esc(m.title)}" />`,
    `<meta property="og:description" content="${esc(m.description)}" />`,
    `<meta property="og:type" content="${m.type ?? "website"}" />`,
    `<meta property="og:url" content="${esc(m.canonical)}" />`,
    `<meta property="og:site_name" content="BIDAAYE" />`,
    img ? `<meta property="og:image" content="${esc(img)}" />` : "",
    `<meta name="twitter:card" content="${img ? "summary_large_image" : "summary"}" />`,
    `<meta name="twitter:title" content="${esc(m.title)}" />`,
    `<meta name="twitter:description" content="${esc(m.description)}" />`,
    img ? `<meta name="twitter:image" content="${esc(img)}" />` : "",
    m.jsonLd ? `<script type="application/ld+json">${JSON.stringify(m.jsonLd).replace(/</g, "\\u003c")}</script>` : "",
  ];
  return tags.filter(Boolean).join("\n    ");
}

let indexHtmlCache: string | null = null;
function indexHtml(): string | null {
  if (!config.CLIENT_DIST) return null;
  if (indexHtmlCache && config.isProd) return indexHtmlCache;
  const f = path.join(path.resolve(config.CLIENT_DIST), "index.html");
  if (!fs.existsSync(f)) return null;
  indexHtmlCache = fs.readFileSync(f, "utf8");
  return indexHtmlCache;
}

/** Serves index.html for client routes with page-specific <title>, description, OG and JSON-LD. */
export const spaHandler = ah(async (req, res, next) => {
  if (req.method !== "GET" || req.path.startsWith("/api/") || req.path.startsWith("/uploads/") || path.extname(req.path)) return next();
  const html = indexHtml();
  if (!html) return next();
  const isAdmin = req.path.startsWith("/admin");
  const head = isAdmin
    ? `<title>Admin | BIDAAYE</title>\n    <meta name="robots" content="noindex, nofollow" />`
    : renderMeta(await metaFor(req));
  res.set("Cache-Control", "no-cache");
  res.type("html").send(html.replace(/<title>[\s\S]*?<\/title>/, "").replace("<!--app-meta-->", () => head)); // function form: "$&" in a title must stay literal
});

export default router;
