import { z } from "zod";

// ───── field helpers ─────
const emptyToNull = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);

const reqStr = (max = 300) => z.string().trim().min(1, "Required").max(max);
const optStr = (max = 5000) => z.preprocess(emptyToNull, z.string().trim().max(max).nullable().optional());

/** http(s) only. Blocks javascript:, data:, etc. */
const httpUrl = z
  .string()
  .trim()
  .max(2048)
  .refine((v) => {
    try {
      const u = new URL(v);
      return u.protocol === "https:" || u.protocol === "http:";
    } catch {
      return false;
    }
  }, "Must be a valid http(s) URL");

const optUrl = z.preprocess(emptyToNull, httpUrl.nullable().optional());

/** Internal upload path (/uploads/...) OR external http(s) URL. */
const mediaRef = z
  .string()
  .trim()
  .max(2048)
  .refine((v) => /^\/uploads\/[a-z0-9-]+\/[\w.-]+$/i.test(v) || httpUrl.safeParse(v).success, "Must be an uploaded file or http(s) URL");
const optMedia = z.preprocess(emptyToNull, mediaRef.nullable().optional());

/** Relative site link (/projects) or external URL — used by navigation & CTAs. */
const linkRef = z
  .string()
  .trim()
  .max(500)
  .refine(
    (v) => /^\/[\w\-/#?=&.]*$/.test(v) || /^#[\w-]+$/.test(v) || /^mailto:[^\s]+$/.test(v) || httpUrl.safeParse(v).success,
    "Must be a site path (/about), mailto:, or http(s) URL",
  );

const optDate = z.preprocess((v) => (v === "" || v === undefined ? null : v), z.coerce.date().nullable().optional());
const strArr = (max = 50, itemMax = 500) =>
  z.preprocess(
    (v) =>
      typeof v === "string"
        ? v
            .split("\n")
            .map((s) => s.trim())
            .filter(Boolean)
        : v,
    z.array(z.string().trim().min(1).max(itemMax)).max(max).default([]),
  );
const mediaArr = z.array(mediaRef).max(40).default([]);
/** Accepts true/false, "true"/"false", "on", 1/0. (z.coerce.boolean would turn "false" into true.) */
const bool = (def = false) =>
  z.preprocess(
    (v) => (v === "true" || v === "on" || v === 1 || v === "1" ? true : v === "false" || v === 0 || v === "0" ? false : v),
    z.boolean().default(def),
  );
const int = (def = 0) => z.coerce.number().int().min(-100000).max(100000).default(def);
const slugField = z.preprocess(
  emptyToNull,
  z
    .string()
    .trim()
    .max(80)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lower-case letters, numbers and hyphens")
    .nullable()
    .optional(),
);

// ───── enums ─────
export const PROJECT_CATEGORIES = [
  "AI Engineering",
  "Artificial Intelligence",
  "Full-Stack Development",
  "Software Development",
  "Data Engineering",
  "Data Analytics",
  "Business Intelligence",
  "Digital Health",
  "Health Information Systems",
  "IT Infrastructure",
  "Networking",
  "Automation",
  "Creative Technology",
] as const;
const PROJECT_STATUS = ["completed", "in-development", "ongoing"] as const;
const EVENT_CATEGORIES = [
  "Conference",
  "Professional Meeting",
  "Technical Workshop",
  "Training Session",
  "Seminar",
  "Speaking Engagement",
  "Training of Trainers",
  "Community Activity",
] as const;
export const BLOG_CATEGORIES = [
  "AI Engineering",
  "Artificial Intelligence",
  "Software Development",
  "Data Engineering",
  "Data Analytics",
  "Digital Health",
  "Health Informatics",
  "Health Information Systems",
  "Automation",
  "Technology",
  "Professional Development",
  "Learning Journey",
] as const;
const INQUIRY_CATEGORIES = [
  "Full-time employment",
  "Remote employment",
  "Freelance project",
  "Consulting",
  "Digital health collaboration",
  "AI / software development project",
  "Training or speaking invitation",
  "Partnership",
  "Other",
] as const;
export const VERIFICATION = ["VERIFIED", "LINK_AVAILABLE", "PENDING", "EXPIRED", "NO_LINK"] as const;

// ───── resource schemas ─────
export const ExperienceSchema = z.object({
  position: reqStr(200),
  organization: reqStr(200),
  employmentType: optStr(80),
  location: optStr(150),
  startDate: optDate,
  endDate: optDate,
  isCurrent: bool(false),
  summary: optStr(3000),
  responsibilities: strArr(40),
  achievements: strArr(40),
  skills: strArr(60, 80),
  relatedProjects: strArr(20, 80),
  logoUrl: optMedia,
  sortOrder: int(),
  isPublished: bool(true),
});

export const ProjectSchema = z.object({
  title: reqStr(200),
  slug: slugField,
  category: z.enum(PROJECT_CATEGORIES),
  status: z.enum(PROJECT_STATUS).default("completed"),
  coverImage: optMedia,
  summary: reqStr(600),
  problem: optStr(5000),
  solution: optStr(5000),
  contribution: optStr(5000),
  technologies: strArr(40, 80),
  features: strArr(40),
  outcomes: optStr(5000),
  projectDate: optDate,
  gallery: mediaArr,
  githubUrl: optUrl,
  liveUrl: optUrl,
  isConfidential: bool(false),
  isFeatured: bool(false),
  isPublished: bool(false),
  sortOrder: int(),
});

export const SkillCategorySchema = z.object({
  name: reqStr(100),
  description: optStr(500),
  icon: optStr(50),
  sortOrder: int(),
});

export const SkillSchema = z.object({
  name: reqStr(100),
  label: optStr(60),
  description: optStr(500),
  categoryId: reqStr(40),
  sortOrder: int(),
  isPublished: bool(true),
});

export const EducationSchema = z.object({
  qualification: reqStr(200),
  institution: reqStr(200),
  field: optStr(200),
  specialization: optStr(200),
  startDate: optDate,
  endDate: optDate,
  isCurrent: bool(false),
  description: optStr(3000),
  courses: strArr(60, 200),
  documents: mediaArr,
  sortOrder: int(),
  isPublished: bool(true),
});

export const CertificateCategorySchema = z.object({
  name: reqStr(100),
  slug: slugField,
  sortOrder: int(),
});

export const CertificateProviderSchema = z.object({
  name: reqStr(100),
  domains: strArr(20, 200).refine(
    (arr) => arr.every((d) => /^[a-z0-9.-]+\.[a-z]{2,}(\/[\w\-/]*)?$/i.test(d)),
    "Each rule must look like example.com or example.com/path",
  ),
  logoUrl: optMedia,
  isActive: bool(true),
});

export const CertificateSchema = z.object({
  title: reqStr(250),
  issuer: reqStr(200),
  provider: optStr(120),
  courseName: optStr(250),
  credentialId: optStr(200),
  credentialUrl: optUrl,
  verificationUrl: optUrl,
  certificateImage: optMedia,
  certificatePdf: optMedia,
  issueDate: optDate,
  expiryDate: optDate,
  verificationStatus: z.preprocess(emptyToNull, z.enum(VERIFICATION).nullable().optional()),
  description: optStr(3000),
  categoryId: z.preprocess(emptyToNull, z.string().max(40).nullable().optional()),
  skills: strArr(40, 80),
  isFeatured: bool(false),
  isPublished: bool(false),
  sortOrder: int(),
});

export const EventSchema = z.object({
  title: reqStr(250),
  slug: slugField,
  category: z.enum(EVENT_CATEGORIES),
  date: optDate,
  endDate: optDate,
  location: optStr(200),
  organizer: optStr(200),
  role: optStr(150),
  description: optStr(8000),
  images: mediaArr,
  presentations: mediaArr,
  certificates: mediaArr,
  documents: mediaArr,
  relatedProjects: strArr(20, 80),
  status: z.enum(["upcoming", "completed"]).default("completed"),
  isPublished: bool(false),
});

export const BlogPostSchema = z.object({
  title: reqStr(250),
  slug: slugField,
  excerpt: optStr(400),
  content: z.string().max(200_000).default(""),
  coverImage: optMedia,
  category: z.enum(BLOG_CATEGORIES),
  tags: strArr(15, 40),
  status: z.enum(["draft", "published", "scheduled"]).default("draft"),
  publishedAt: optDate,
  seoTitle: optStr(70),
  seoDescription: optStr(170),
});

export const ServiceSchema = z.object({
  title: reqStr(200),
  slug: slugField,
  icon: optStr(50),
  description: reqStr(2000),
  problem: optStr(2000),
  deliverables: strArr(20),
  technologies: strArr(30, 80),
  benefits: strArr(20),
  availability: z.enum(["offered", "developing"]).default("offered"),
  sortOrder: int(),
  isPublished: bool(true),
});

export const TestimonialSchema = z.object({
  name: reqStr(120),
  role: optStr(120),
  organization: optStr(150),
  quote: reqStr(1500),
  avatarUrl: optMedia,
  sortOrder: int(),
  isPublished: bool(false),
});

export const SocialLinkSchema = z.object({
  platform: z.enum(["linkedin", "github", "x", "facebook", "instagram", "youtube", "tiktok", "email", "website", "whatsapp", "other"]),
  label: reqStr(80),
  url: z
    .string()
    .trim()
    .max(500)
    .refine((v) => /^mailto:[^\s@]+@[^\s@]+$/.test(v) || httpUrl.safeParse(v).success, "Must be an http(s) or mailto: link"),
  icon: optStr(50),
  sortOrder: int(),
  isPublished: bool(true),
});

export const NavItemSchema = z.object({
  label: reqStr(60),
  href: linkRef,
  location: z.enum(["header", "footer"]).default("header"),
  sortOrder: int(),
  isVisible: bool(true),
});

export const DocumentSchema = z.object({
  kind: z.enum(["cv", "portfolio", "other"]).default("cv"),
  title: reqStr(200),
  fileUrl: mediaRef,
  version: optStr(40),
  isCurrent: bool(false),
  isPublished: bool(true),
});

export const InquiryUpdateSchema = z.object({
  status: z.enum(["new", "read", "replied", "archived"]),
});

// ───── public forms ─────
const antiSpam = {
  website: z.string().max(2000).optional().default(""), // honeypot: a filled value is discarded by the route
  startedAt: z.coerce.number().optional(), // ms timestamp from when the form rendered
};

export const ContactSchema = z.object({
  name: reqStr(120),
  email: z.string().trim().email().max(200),
  subject: optStr(200),
  message: z.string().trim().min(10, "Please write at least 10 characters").max(5000),
  ...antiSpam,
});

export const HireSchema = z.object({
  name: reqStr(120),
  email: z.string().trim().email().max(200),
  organization: optStr(200),
  category: z.enum(INQUIRY_CATEGORIES),
  projectTitle: optStr(200),
  budget: optStr(100),
  timeline: optStr(100),
  message: z.string().trim().min(10, "Please write at least 10 characters").max(8000),
  ...antiSpam,
});

// ───── settings (singletons) ─────
const cta = z.object({ label: reqStr(40), href: linkRef });

export const SETTINGS_SCHEMAS = {
  profile: z.object({
    fullName: reqStr(120),
    brandName: reqStr(60),
    brandIdentity: optStr(80),
    headline: reqStr(200),
    tagline: optStr(200),
    secondaryStatement: optStr(120),
    shortBio: optStr(1200),
    location: optStr(120),
    emails: z
      .array(z.object({ label: reqStr(60), email: z.string().trim().email() }))
      .max(5)
      .default([]),
    phone: optStr(60),
    photoUrl: optMedia,
    altPhotoUrl: optMedia,
    logoUrl: optMedia,
  }),
  homepage: z.object({
    greeting: reqStr(120),
    rotatingTitles: z
      .array(z.object({ text: reqStr(80), emphasis: z.boolean().default(false) }))
      .min(1)
      .max(12),
    description: optStr(400),
    primaryCta: cta,
    secondaryCta: cta,
    showCvButton: z.boolean().default(true),
    heroVisual: z.enum(["neural", "nodes", "grid"]).default("neural"),
    sections: z
      .array(
        z.object({
          key: z.enum([
            "pillars",
            "about",
            "projects",
            "experience",
            "skills",
            "education",
            "certificates",
            "events",
            "blog",
            "services",
            "testimonials",
            "cta",
          ]),
          enabled: z.boolean(),
          title: optStr(120),
        }),
      )
      .max(20),
  }),
  pillars: z.object({
    items: z
      .array(
        z.object({
          title: reqStr(80),
          tagline: optStr(160),
          description: optStr(800),
          icon: optStr(40),
          focus: z.array(z.string().trim().min(1).max(80)).max(20).default([]),
          primary: z.boolean().default(false),
        }),
      )
      .min(1)
      .max(6),
  }),
  about: z.object({
    biography: z.string().max(20_000).default(""),
    careerJourney: z.string().max(20_000).default(""),
    technicalInterests: z.array(z.string().trim().min(1).max(100)).max(40).default([]),
    currentLearning: z
      .array(z.object({ title: reqStr(120), status: optStr(60), note: optStr(400) }))
      .max(30)
      .default([]),
    objectives: z.array(z.string().trim().min(1).max(300)).max(20).default([]),
    values: z
      .array(z.object({ title: reqStr(80), description: optStr(400) }))
      .max(12)
      .default([]),
    ambitions: z.string().max(5000).default(""),
  }),
  availability: z.object({
    status: z.enum(["available", "limited", "unavailable"]),
    message: optStr(300),
    openTo: z.array(z.string().trim().min(1).max(80)).max(15).default([]),
  }),
  seo: z.object({
    siteUrl: optUrl,
    defaultTitle: reqStr(100),
    titleTemplate: reqStr(80),
    description: reqStr(200),
    keywords: z.array(z.string().trim().min(1).max(60)).max(30).default([]),
    ogImage: optMedia,
    twitterHandle: optStr(40),
  }),
  footer: z.object({
    text: optStr(400),
    copyright: optStr(200),
    showSocial: z.boolean().default(true),
  }),
} as const;

export type SettingKey = keyof typeof SETTINGS_SCHEMAS;
export const SETTING_KEYS = Object.keys(SETTINGS_SCHEMAS) as SettingKey[];
