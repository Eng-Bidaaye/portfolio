import type { Request } from "express";
import type { ZodTypeAny } from "zod";
import { prisma } from "./db.js";
import { DEFAULT_PROVIDERS, detectProvider, resolveVerificationStatus, type ProviderEntry } from "./lib/certificates.js";
import { badRequest, conflict } from "./lib/http.js";
import * as S from "./lib/schemas.js";
import { excerptFrom, readingMinutes, slugify } from "./lib/text.js";

type Data = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any -- records differ per resource; each is validated by its Zod schema
type Ctx = { req: Request; existing: Data | null };

export type ResourceDef = {
  model: string; // Prisma delegate name
  label: string;
  schema?: ZodTypeAny; // omitted => no create/update via generic API
  updateSchema?: ZodTypeAny;
  search: string[];
  orderBy: Data | Data[];
  filters?: string[]; // fields usable as ?filter.<field>=value
  include?: Data;
  writeRoles?: ("ADMIN" | "EDITOR")[];
  allowCreate?: boolean;
  sortable?: boolean; // has sortOrder → supports /reorder
  prepare?: (data: Data, ctx: Ctx) => Promise<Data>;
  afterSave?: (record: Data, ctx: Ctx) => Promise<void>;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Prisma has no shared type for looking up a model by name
export const delegate = (model: string) => (prisma as any)[model];

async function uniqueSlug(model: string, base: string, excludeId?: string): Promise<string> {
  const root = slugify(base);
  let slug = root;
  for (let i = 2; i < 500; i++) {
    const found = await delegate(model).findFirst({
      where: { slug, ...(excludeId ? { NOT: { id: excludeId } } : {}) },
      select: { id: true },
    });
    if (!found) return slug;
    slug = `${root}-${i}`;
  }
  throw conflict("Could not generate a unique slug");
}

const withSlug =
  (model: string, from = "title") =>
  async (d: Data, { existing }: Ctx) => ({
    ...d,
    slug: d.slug ? await uniqueSlug(model, d.slug, existing?.id) : (existing?.slug ?? (await uniqueSlug(model, d[from]))),
  });

function checkDateRange(d: Data, start: string, end: string) {
  if (d[start] && d[end] && new Date(d[end]) < new Date(d[start])) throw badRequest(`${end} cannot be before ${start}`);
}

export async function loadProviderRegistry(): Promise<ProviderEntry[]> {
  const rows = await prisma.certificateProvider.findMany({ where: { isActive: true }, select: { name: true, domains: true } });
  return rows.length ? rows : DEFAULT_PROVIDERS;
}

/** Duplicate rule: same credential URL, or same credential ID from the same issuer. */
export async function findDuplicateCertificate(d: Data, excludeId?: string) {
  const or: Data[] = [];
  if (d.credentialUrl) or.push({ credentialUrl: d.credentialUrl });
  if (d.credentialId) or.push({ credentialId: d.credentialId, issuer: { equals: d.issuer, mode: "insensitive" } });
  if (!or.length) return null;
  return prisma.certificate.findFirst({
    where: { OR: or, ...(excludeId ? { NOT: { id: excludeId } } : {}) },
    select: { id: true, title: true },
  });
}

export const RESOURCES: Record<string, ResourceDef> = {
  experience: {
    model: "experience",
    label: "Experience",
    schema: S.ExperienceSchema,
    search: ["position", "organization", "location"],
    orderBy: [{ sortOrder: "asc" }, { startDate: "desc" }],
    sortable: true,
    prepare: async (d) => {
      checkDateRange(d, "startDate", "endDate");
      return d.isCurrent ? { ...d, endDate: null } : d;
    },
  },
  projects: {
    model: "project",
    label: "Project",
    schema: S.ProjectSchema,
    search: ["title", "summary", "category"],
    filters: ["category", "status", "isPublished", "isFeatured"],
    orderBy: [{ sortOrder: "asc" }, { projectDate: "desc" }],
    sortable: true,
    prepare: withSlug("project"),
  },
  skillCategories: {
    model: "skillCategory",
    label: "Skill category",
    schema: S.SkillCategorySchema,
    search: ["name"],
    orderBy: { sortOrder: "asc" },
    include: { _count: { select: { skills: true } } },
    sortable: true,
  },
  skills: {
    model: "skill",
    label: "Skill",
    schema: S.SkillSchema,
    search: ["name", "label"],
    filters: ["categoryId"],
    orderBy: [{ category: { sortOrder: "asc" } }, { sortOrder: "asc" }],
    include: { category: { select: { id: true, name: true } } },
    sortable: true,
  },
  education: {
    model: "education",
    label: "Education",
    schema: S.EducationSchema,
    search: ["qualification", "institution", "field"],
    orderBy: [{ sortOrder: "asc" }, { startDate: "desc" }],
    sortable: true,
    prepare: async (d) => {
      checkDateRange(d, "startDate", "endDate");
      return d;
    },
  },
  certificateCategories: {
    model: "certificateCategory",
    label: "Certificate category",
    schema: S.CertificateCategorySchema,
    search: ["name"],
    orderBy: { sortOrder: "asc" },
    sortable: true,
    prepare: async (d, { existing }) => ({ ...d, slug: d.slug || existing?.slug || slugify(d.name) }),
  },
  certificateProviders: {
    model: "certificateProvider",
    label: "Certificate provider",
    schema: S.CertificateProviderSchema,
    search: ["name"],
    orderBy: { name: "asc" },
    writeRoles: ["ADMIN"],
    prepare: async (d) => ({
      ...d,
      domains: d.domains.map((x: string) =>
        x
          .toLowerCase()
          .replace(/^https?:\/\//, "")
          .replace(/^www\./, ""),
      ),
    }),
  },
  certificates: {
    model: "certificate",
    label: "Certificate",
    schema: S.CertificateSchema,
    search: ["title", "issuer", "provider", "credentialId"],
    filters: ["categoryId", "verificationStatus", "isPublished", "isFeatured", "provider"],
    orderBy: [{ sortOrder: "asc" }, { issueDate: "desc" }],
    include: { category: { select: { id: true, name: true, slug: true } } },
    sortable: true,
    prepare: async (d, { req, existing }) => {
      checkDateRange(d, "issueDate", "expiryDate");
      const registry = await loadProviderRegistry();
      let providerDomain: string | null = null;
      let provider = d.provider ?? null;
      const primary = d.credentialUrl || d.verificationUrl;
      if (primary) {
        const r = detectProvider(primary, registry);
        if (!r.valid) throw badRequest(r.error);
        providerDomain = r.domain;
        if (!provider && r.provider) provider = r.provider; // manual value always wins
      }
      for (const key of ["credentialUrl", "verificationUrl"] as const) {
        if (d[key] && !detectProvider(d[key], registry).valid) throw badRequest(`${key} must be a public http(s) URL.`);
      }
      if (req.query.allowDuplicate !== "1") {
        const dup = await findDuplicateCertificate(d, existing?.id);
        if (dup) throw conflict(`Possible duplicate of "${dup.title}".`, { duplicateId: dup.id });
      }
      const isAdmin = req.user?.role === "ADMIN";
      const status = resolveVerificationStatus({
        requested: d.verificationStatus ?? undefined,
        actorIsAdmin: isAdmin,
        credentialUrl: d.credentialUrl,
        verificationUrl: d.verificationUrl,
        expiryDate: d.expiryDate,
        previous: existing
          ? { status: existing.verificationStatus, credentialUrl: existing.credentialUrl, verificationUrl: existing.verificationUrl }
          : null,
      });
      const becameVerified = status === "VERIFIED" && existing?.verificationStatus !== "VERIFIED";
      return {
        ...d,
        provider,
        providerDomain,
        verificationStatus: status,
        verifiedAt: status === "VERIFIED" ? (becameVerified ? new Date() : (existing?.verifiedAt ?? new Date())) : null,
        verifiedById: status === "VERIFIED" ? (becameVerified ? req.user!.id : (existing?.verifiedById ?? req.user!.id)) : null,
      };
    },
  },
  events: {
    model: "event",
    label: "Event",
    schema: S.EventSchema,
    search: ["title", "organizer", "location"],
    filters: ["category", "status", "isPublished"],
    orderBy: { date: "desc" },
    prepare: async (d, ctx) => {
      checkDateRange(d, "date", "endDate");
      return withSlug("event")(d, ctx);
    },
  },
  posts: {
    model: "blogPost",
    label: "Article",
    schema: S.BlogPostSchema,
    search: ["title", "excerpt", "category"],
    filters: ["category", "status"],
    orderBy: [{ publishedAt: { sort: "desc", nulls: "first" } }, { updatedAt: "desc" }],
    prepare: async (d, ctx) => {
      const now = new Date();
      if (d.status === "scheduled") {
        if (!d.publishedAt || new Date(d.publishedAt) <= now) throw badRequest("Scheduled articles need a future publish date.");
      }
      if (d.status === "published" && !d.publishedAt) d.publishedAt = ctx.existing?.publishedAt ?? now;
      if (d.status === "draft") d.publishedAt = d.publishedAt ?? null;
      return {
        ...(await withSlug("blogPost")(d, ctx)),
        readingMinutes: readingMinutes(d.content ?? ""),
        excerpt: d.excerpt || excerptFrom(d.content ?? ""),
      };
    },
  },
  services: {
    model: "service",
    label: "Service",
    schema: S.ServiceSchema,
    search: ["title", "description"],
    filters: ["availability"],
    orderBy: { sortOrder: "asc" },
    sortable: true,
    prepare: withSlug("service"),
  },
  testimonials: {
    model: "testimonial",
    label: "Testimonial",
    schema: S.TestimonialSchema,
    search: ["name", "organization", "quote"],
    orderBy: { sortOrder: "asc" },
    sortable: true,
  },
  socialLinks: {
    model: "socialLink",
    label: "Social link",
    schema: S.SocialLinkSchema,
    search: ["label", "platform"],
    orderBy: { sortOrder: "asc" },
    sortable: true,
  },
  navItems: {
    model: "navItem",
    label: "Navigation item",
    schema: S.NavItemSchema,
    search: ["label", "href"],
    filters: ["location"],
    orderBy: [{ location: "asc" }, { sortOrder: "asc" }],
    sortable: true,
  },
  documents: {
    model: "document",
    label: "Document",
    schema: S.DocumentSchema,
    search: ["title", "version"],
    filters: ["kind"],
    orderBy: { createdAt: "desc" },
    afterSave: async (rec) => {
      if (rec.isCurrent) {
        await prisma.document.updateMany({ where: { kind: rec.kind, NOT: { id: rec.id } }, data: { isCurrent: false } });
      }
    },
  },
  inquiries: {
    model: "inquiry",
    label: "Inquiry",
    updateSchema: S.InquiryUpdateSchema,
    allowCreate: false,
    search: ["name", "email", "organization", "message", "projectTitle"],
    filters: ["status", "type", "category"],
    orderBy: { createdAt: "desc" },
  },
};
