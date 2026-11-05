import { fmtDate, fmtMonth, fmtRange, STATUS_LABEL } from "../lib/format";
import { BLOG_CATEGORIES, EVENT_CATEGORIES, PROJECT_CATEGORIES } from "../lib/types";
import type { ResourceConfig, Row } from "./ResourcePage";

const pubBadge = (on: boolean, onLabel = "Published", offLabel = "Draft") => (
  <span className={`rounded-md px-1.5 py-0.5 text-xs font-semibold ${on ? "bg-ok/15 text-ok" : "bg-surface-2 text-ink"}`}>
    {on ? onLabel : offLabel}
  </span>
);
const opt = (arr: string[]) => arr.map((v) => ({ value: v, label: v }));
const edit = (r: Row, k: string) =>
  typeof r[k] === "string" && /EDIT ME/i.test(r[k]) ? (
    <span className="ml-1 rounded bg-accent/20 px-1 text-[0.7rem] font-bold">needs info</span>
  ) : null;

export const projectsCfg: ResourceConfig = {
  resource: "projects",
  title: "Projects",
  singular: "Project",
  intro: "Draft projects stay private. Mark government or healthcare work as confidential to hide repository and live links.",
  columns: [
    {
      key: "title",
      label: "Project",
      render: (r) => (
        <>
          {r.title}
          {edit(r, "summary")}
        </>
      ),
    },
    { key: "category", label: "Category" },
    { key: "status", label: "Status", render: (r) => STATUS_LABEL[r.status] },
    { key: "isPublished", label: "Visibility", render: (r) => pubBadge(r.isPublished) },
    { key: "views", label: "Views", className: "text-right" },
  ],
  filters: [
    { key: "category", label: "Category", options: opt(PROJECT_CATEGORIES) },
    {
      key: "isPublished",
      label: "Visibility",
      options: [
        { value: "true", label: "Published" },
        { value: "false", label: "Draft" },
      ],
    },
  ],
  publishKey: "isPublished",
  featureKey: "isFeatured",
  sortable: true,
  viewPath: (r) => (r.isPublished ? `/projects/${r.slug}` : null),
  defaults: { status: "completed", isPublished: false },
  fields: [
    { name: "title", label: "Project name", type: "text", required: true, maxLength: 200 },
    { name: "slug", label: "URL slug", type: "slug", hint: "Leave blank to generate from the name." },
    { name: "category", label: "Category", type: "select", options: PROJECT_CATEGORIES, required: true },
    {
      name: "status",
      label: "Status",
      type: "select",
      required: true,
      options: [
        { value: "completed", label: "Completed" },
        { value: "in-development", label: "In development" },
        { value: "ongoing", label: "Ongoing" },
      ],
    },
    {
      name: "summary",
      label: "Short description",
      type: "textarea",
      required: true,
      maxLength: 600,
      hint: "Shown on cards and in search results.",
    },
    { name: "coverImage", label: "Cover image", type: "media", folder: "projects" },
    { name: "projectDate", label: "Project date", type: "date" },
    { name: "problem", label: "Problem statement", type: "textarea" },
    { name: "solution", label: "Solution", type: "textarea" },
    { name: "contribution", label: "My contribution", type: "textarea" },
    { name: "outcomes", label: "Results or outcomes", type: "textarea", hint: "Only real, verifiable results." },
    { name: "technologies", label: "Technologies", type: "tags" },
    { name: "features", label: "Main features", type: "lines" },
    { name: "gallery", label: "Gallery", type: "mediaList", folder: "projects" },
    { name: "githubUrl", label: "GitHub repository URL", type: "text", placeholder: "https://github.com/…" },
    { name: "liveUrl", label: "Live demo URL", type: "text", placeholder: "https://…" },
    {
      name: "isConfidential",
      label: "Confidential system",
      type: "checkbox",
      hint: "Hides repo/live links and shows a data-protection notice.",
    },
    { name: "isFeatured", label: "Featured on homepage", type: "checkbox" },
    { name: "isPublished", label: "Published", type: "checkbox" },
    { name: "sortOrder", label: "Sort order", type: "number" },
  ],
};

export const experienceCfg: ResourceConfig = {
  resource: "experience",
  title: "Experience",
  singular: "Experience record",
  columns: [
    {
      key: "position",
      label: "Position",
      render: (r) => (
        <>
          {r.position}
          {edit(r, "organization")}
          {edit(r, "summary")}
        </>
      ),
    },
    { key: "organization", label: "Organisation" },
    { key: "dates", label: "Dates", render: (r) => fmtRange(r.startDate, r.endDate, r.isCurrent) ?? "—" },
    { key: "isPublished", label: "Visibility", render: (r) => pubBadge(r.isPublished) },
  ],
  publishKey: "isPublished",
  sortable: true,
  viewPath: () => "/experience",
  defaults: { isPublished: true },
  fields: [
    { name: "position", label: "Position title", type: "text", required: true },
    { name: "organization", label: "Organisation", type: "text", required: true },
    {
      name: "employmentType",
      label: "Employment type",
      type: "select",
      options: ["Full-time", "Part-time", "Contract", "Consultancy", "Internship", "Volunteer"],
    },
    { name: "location", label: "Location", type: "text" },
    { name: "startDate", label: "Start date", type: "date" },
    { name: "endDate", label: "End date", type: "date", showIf: (v) => !v.isCurrent },
    { name: "isCurrent", label: "I currently work here", type: "checkbox" },
    { name: "logoUrl", label: "Organisation logo", type: "media", folder: "logos" },
    { name: "summary", label: "Summary", type: "textarea" },
    { name: "responsibilities", label: "Responsibilities", type: "lines" },
    { name: "achievements", label: "Achievements", type: "lines", hint: "Only real, verifiable achievements." },
    { name: "skills", label: "Related skills", type: "tags" },
    { name: "relatedProjects", label: "Related project slugs", type: "tags", hint: "e.g. raad-ehr-implementation-support" },
    { name: "isPublished", label: "Published", type: "checkbox" },
    { name: "sortOrder", label: "Sort order", type: "number" },
  ],
};

export const educationCfg: ResourceConfig = {
  resource: "education",
  title: "Education",
  singular: "Education record",
  columns: [
    {
      key: "qualification",
      label: "Qualification",
      render: (r) => (
        <>
          {r.qualification}
          {edit(r, "institution")}
        </>
      ),
    },
    { key: "institution", label: "Institution" },
    { key: "dates", label: "Dates", render: (r) => (r.isCurrent ? "In progress" : (fmtRange(r.startDate, r.endDate) ?? "—")) },
    { key: "isPublished", label: "Visibility", render: (r) => pubBadge(r.isPublished) },
  ],
  publishKey: "isPublished",
  sortable: true,
  viewPath: () => "/education",
  defaults: { isPublished: true },
  fields: [
    { name: "qualification", label: "Qualification", type: "text", required: true },
    { name: "institution", label: "Institution", type: "text", required: true },
    { name: "field", label: "Field of study", type: "text" },
    { name: "specialization", label: "Specialisation", type: "text" },
    { name: "startDate", label: "Start date", type: "date" },
    { name: "endDate", label: "Completion date", type: "date", showIf: (v) => !v.isCurrent },
    { name: "isCurrent", label: "Currently studying", type: "checkbox" },
    { name: "description", label: "Description", type: "textarea" },
    { name: "courses", label: "Relevant courses & training", type: "lines" },
    { name: "documents", label: "Supporting documents", type: "mediaList", accept: "any", folder: "documents" },
    { name: "isPublished", label: "Published", type: "checkbox" },
    { name: "sortOrder", label: "Sort order", type: "number" },
  ],
};

export const skillCategoriesCfg: ResourceConfig = {
  resource: "skillCategories",
  title: "Skill categories",
  singular: "Skill category",
  columns: [
    { key: "name", label: "Category" },
    { key: "count", label: "Skills", render: (r) => r._count?.skills ?? 0 },
  ],
  sortable: true,
  viewPath: () => "/skills",
  fields: [
    { name: "name", label: "Name", type: "text", required: true },
    { name: "icon", label: "Icon", type: "icon" },
    { name: "description", label: "Description", type: "textarea", wide: true },
    { name: "sortOrder", label: "Sort order", type: "number" },
  ],
};

export const skillsCfg: ResourceConfig = {
  resource: "skills",
  title: "Skills",
  singular: "Skill",
  intro: "Use labels like “Professional” or “Learning” to be clear about depth. No percentages.",
  columns: [
    { key: "name", label: "Skill" },
    { key: "category", label: "Category", render: (r) => r.category?.name },
    { key: "label", label: "Label", render: (r) => r.label ?? "—" },
    { key: "isPublished", label: "Visibility", render: (r) => pubBadge(r.isPublished, "Shown", "Hidden") },
  ],
  publishKey: "isPublished",
  sortable: false,
  defaults: { isPublished: true },
  fields: [
    { name: "name", label: "Skill name", type: "text", required: true },
    {
      name: "categoryId",
      label: "Category",
      type: "relation",
      relation: { resource: "skillCategories", labelKey: "name" },
      required: true,
    },
    {
      name: "label",
      label: "Label",
      type: "select",
      options: ["Professional", "Learning", "Familiar"],
      hint: "Optional — shown beside the skill.",
    },
    { name: "description", label: "Description", type: "textarea", wide: true },
    { name: "isPublished", label: "Shown on the site", type: "checkbox" },
    { name: "sortOrder", label: "Sort order", type: "number" },
  ],
};

export const eventsCfg: ResourceConfig = {
  resource: "events",
  title: "Events",
  singular: "Event",
  columns: [
    {
      key: "title",
      label: "Event",
      render: (r) => (
        <>
          {r.title}
          {edit(r, "description")}
        </>
      ),
    },
    { key: "category", label: "Type" },
    { key: "date", label: "Date", render: (r) => fmtDate(r.date) ?? "—" },
    { key: "status", label: "Status", render: (r) => STATUS_LABEL[r.status] },
    { key: "isPublished", label: "Visibility", render: (r) => pubBadge(r.isPublished) },
  ],
  filters: [
    {
      key: "status",
      label: "Status",
      options: [
        { value: "upcoming", label: "Upcoming" },
        { value: "completed", label: "Completed" },
      ],
    },
  ],
  publishKey: "isPublished",
  viewPath: (r) => (r.isPublished ? `/events/${r.slug}` : null),
  defaults: { status: "completed" },
  fields: [
    { name: "title", label: "Event title", type: "text", required: true },
    { name: "slug", label: "URL slug", type: "slug", hint: "Leave blank to generate." },
    { name: "category", label: "Type", type: "select", options: EVENT_CATEGORIES, required: true },
    {
      name: "status",
      label: "Status",
      type: "select",
      required: true,
      options: [
        { value: "upcoming", label: "Upcoming" },
        { value: "completed", label: "Completed" },
      ],
    },
    { name: "date", label: "Date", type: "date" },
    { name: "endDate", label: "End date", type: "date" },
    { name: "location", label: "Location", type: "text" },
    { name: "organizer", label: "Organiser", type: "text" },
    { name: "role", label: "My role", type: "text", placeholder: "Participant, Trainer, Speaker…" },
    { name: "description", label: "Description", type: "markdown" },
    { name: "images", label: "Event photos", type: "mediaList", folder: "events" },
    { name: "presentations", label: "Presentation files", type: "mediaList", accept: "any", folder: "events" },
    { name: "certificates", label: "Certificates", type: "mediaList", accept: "any", folder: "certificates" },
    { name: "documents", label: "Supporting documents", type: "mediaList", accept: "any", folder: "documents" },
    { name: "relatedProjects", label: "Related project slugs", type: "tags" },
    { name: "isPublished", label: "Published", type: "checkbox" },
  ],
};

export const postsCfg: ResourceConfig = {
  resource: "posts",
  title: "Blog articles",
  singular: "Article",
  intro: "Schedule an article by choosing “Scheduled” with a future publish date — it goes live automatically.",
  columns: [
    { key: "title", label: "Title" },
    { key: "category", label: "Category" },
    {
      key: "status",
      label: "Status",
      render: (r) =>
        r.status === "published" ? (
          pubBadge(true)
        ) : r.status === "scheduled" ? (
          <span className="rounded-md bg-accent/15 px-1.5 py-0.5 text-xs font-semibold">Scheduled {fmtDate(r.publishedAt)}</span>
        ) : (
          pubBadge(false)
        ),
    },
    { key: "publishedAt", label: "Published", render: (r) => fmtDate(r.publishedAt) ?? "—" },
    { key: "views", label: "Views", className: "text-right" },
  ],
  filters: [
    {
      key: "status",
      label: "Status",
      options: [
        { value: "draft", label: "Draft" },
        { value: "published", label: "Published" },
        { value: "scheduled", label: "Scheduled" },
      ],
    },
    { key: "category", label: "Category", options: opt(BLOG_CATEGORIES) },
  ],
  viewPath: (r) => (r.status !== "draft" && r.publishedAt && new Date(r.publishedAt) <= new Date() ? `/blog/${r.slug}` : null),
  defaults: { status: "draft", category: "Technology", content: "" },
  fields: [
    { name: "title", label: "Title", type: "text", required: true },
    { name: "slug", label: "URL slug", type: "slug", hint: "Leave blank to generate." },
    { name: "category", label: "Category", type: "select", options: BLOG_CATEGORIES, required: true },
    {
      name: "status",
      label: "Status",
      type: "select",
      required: true,
      options: [
        { value: "draft", label: "Draft" },
        { value: "published", label: "Published" },
        { value: "scheduled", label: "Scheduled" },
      ],
    },
    { name: "publishedAt", label: "Publish date & time", type: "datetime", hint: "Required for scheduled articles." },
    { name: "coverImage", label: "Cover image", type: "media", folder: "blog" },
    { name: "excerpt", label: "Excerpt", type: "textarea", maxLength: 400, hint: "Leave blank to use the first lines of the article." },
    { name: "content", label: "Article", type: "markdown" },
    { name: "tags", label: "Tags", type: "tags" },
    { name: "seoTitle", label: "SEO title", type: "text", maxLength: 70, hint: "Up to 70 characters." },
    { name: "seoDescription", label: "SEO description", type: "text", maxLength: 170, hint: "Up to 170 characters." },
  ],
};

export const servicesCfg: ResourceConfig = {
  resource: "services",
  title: "Services",
  singular: "Service",
  columns: [
    { key: "title", label: "Service" },
    { key: "availability", label: "Availability", render: (r) => (r.availability === "offered" ? "Offered now" : "Developing") },
    { key: "isPublished", label: "Visibility", render: (r) => pubBadge(r.isPublished) },
  ],
  publishKey: "isPublished",
  sortable: true,
  viewPath: () => "/services",
  defaults: { availability: "offered", isPublished: true },
  fields: [
    { name: "title", label: "Service name", type: "text", required: true },
    { name: "slug", label: "URL slug", type: "slug" },
    { name: "icon", label: "Icon", type: "icon" },
    {
      name: "availability",
      label: "Availability",
      type: "select",
      required: true,
      options: [
        { value: "offered", label: "Offered now" },
        { value: "developing", label: "Developing capability" },
      ],
    },
    { name: "description", label: "Description", type: "textarea", required: true },
    { name: "problem", label: "Problem addressed", type: "textarea" },
    { name: "deliverables", label: "Deliverables", type: "lines" },
    { name: "benefits", label: "Benefits", type: "lines" },
    { name: "technologies", label: "Technologies", type: "tags" },
    { name: "isPublished", label: "Published", type: "checkbox" },
    { name: "sortOrder", label: "Sort order", type: "number" },
  ],
};

export const testimonialsCfg: ResourceConfig = {
  resource: "testimonials",
  title: "Testimonials",
  singular: "Testimonial",
  intro: "Only publish testimonials with the person's permission.",
  columns: [
    { key: "name", label: "Name" },
    { key: "organization", label: "Organisation", render: (r) => r.organization ?? "—" },
    { key: "isPublished", label: "Visibility", render: (r) => pubBadge(r.isPublished) },
  ],
  publishKey: "isPublished",
  sortable: true,
  fields: [
    { name: "name", label: "Name", type: "text", required: true },
    { name: "role", label: "Role", type: "text" },
    { name: "organization", label: "Organisation", type: "text" },
    { name: "avatarUrl", label: "Photo", type: "media", folder: "general" },
    { name: "quote", label: "Testimonial", type: "textarea", required: true },
    { name: "isPublished", label: "Published (I have permission)", type: "checkbox" },
    { name: "sortOrder", label: "Sort order", type: "number" },
  ],
};

export const socialCfg: ResourceConfig = {
  resource: "socialLinks",
  title: "Social links",
  singular: "Social link",
  columns: [
    { key: "label", label: "Label" },
    { key: "platform", label: "Platform" },
    { key: "url", label: "URL", render: (r) => <span className="break-all">{r.url}</span> },
    { key: "isPublished", label: "Visibility", render: (r) => pubBadge(r.isPublished, "Shown", "Hidden") },
  ],
  publishKey: "isPublished",
  sortable: true,
  defaults: { platform: "linkedin", isPublished: true },
  fields: [
    {
      name: "platform",
      label: "Platform",
      type: "select",
      required: true,
      options: ["linkedin", "github", "x", "facebook", "instagram", "youtube", "tiktok", "whatsapp", "email", "website", "other"],
    },
    { name: "label", label: "Label", type: "text", required: true },
    { name: "url", label: "URL", type: "text", required: true, wide: true, hint: "https://… or mailto:you@example.com" },
    { name: "isPublished", label: "Shown on the site", type: "checkbox" },
    { name: "sortOrder", label: "Sort order", type: "number" },
  ],
};

export const navCfg: ResourceConfig = {
  resource: "navItems",
  title: "Navigation",
  singular: "Menu item",
  intro: "Header items appear in the main menu; footer items appear in the footer.",
  columns: [
    { key: "label", label: "Label" },
    { key: "href", label: "Link" },
    { key: "location", label: "Location", render: (r) => (r.location === "header" ? "Header" : "Footer") },
    { key: "isVisible", label: "Visibility", render: (r) => pubBadge(r.isVisible, "Shown", "Hidden") },
  ],
  filters: [
    {
      key: "location",
      label: "Location",
      options: [
        { value: "header", label: "Header" },
        { value: "footer", label: "Footer" },
      ],
    },
  ],
  publishKey: "isVisible",
  sortable: true,
  defaults: { location: "header", isVisible: true },
  fields: [
    { name: "label", label: "Label", type: "text", required: true },
    { name: "href", label: "Link", type: "text", required: true, hint: "Site path (/projects) or full URL." },
    {
      name: "location",
      label: "Location",
      type: "select",
      required: true,
      options: [
        { value: "header", label: "Header" },
        { value: "footer", label: "Footer" },
      ],
    },
    { name: "isVisible", label: "Visible", type: "checkbox" },
    { name: "sortOrder", label: "Sort order", type: "number" },
  ],
};

export const documentsCfg: ResourceConfig = {
  resource: "documents",
  title: "CV & documents",
  singular: "Document",
  intro:
    "Mark one CV as current — the public “Download my CV” button always serves it. Uploading a new current CV replaces the old one automatically.",
  columns: [
    { key: "title", label: "Title" },
    { key: "kind", label: "Type", render: (r) => ({ cv: "CV", portfolio: "Portfolio", other: "Other" })[r.kind as string] },
    { key: "version", label: "Version", render: (r) => r.version ?? "—" },
    {
      key: "isCurrent",
      label: "Current",
      render: (r) => (r.isCurrent ? <span className="rounded-md bg-ok/15 px-1.5 py-0.5 text-xs font-semibold text-ok">Current</span> : "—"),
    },
    { key: "updatedAt", label: "Updated", render: (r) => fmtMonth(r.updatedAt) },
  ],
  filters: [
    {
      key: "kind",
      label: "Type",
      options: [
        { value: "cv", label: "CV" },
        { value: "portfolio", label: "Portfolio" },
        { value: "other", label: "Other" },
      ],
    },
  ],
  publishKey: "isPublished",
  defaults: { kind: "cv", isCurrent: true, isPublished: true },
  fields: [
    { name: "title", label: "Title", type: "text", required: true },
    {
      name: "kind",
      label: "Type",
      type: "select",
      required: true,
      options: [
        { value: "cv", label: "CV" },
        { value: "portfolio", label: "Portfolio" },
        { value: "other", label: "Other" },
      ],
    },
    { name: "fileUrl", label: "File (PDF or .docx)", type: "media", accept: "document", folder: "documents", required: true, wide: true },
    { name: "version", label: "Version", type: "text", placeholder: "2026-11" },
    { name: "isCurrent", label: "Current version", type: "checkbox", hint: "Serve this file from the public download button." },
    { name: "isPublished", label: "Published", type: "checkbox" },
  ],
};

export const certCategoriesCfg: ResourceConfig = {
  resource: "certificateCategories",
  title: "Certificate categories",
  singular: "Category",
  columns: [
    { key: "name", label: "Name" },
    { key: "slug", label: "Slug" },
  ],
  sortable: true,
  fields: [
    { name: "name", label: "Name", type: "text", required: true },
    { name: "slug", label: "Slug", type: "slug" },
    { name: "sortOrder", label: "Sort order", type: "number" },
  ],
};

export const providersCfg: ResourceConfig = {
  resource: "certificateProviders",
  title: "Provider registry",
  singular: "Provider",
  intro: "Domains used to recognise certificate URLs. Add a path to narrow a rule, e.g. linkedin.com/learning. Admins only.",
  columns: [
    { key: "name", label: "Provider" },
    { key: "domains", label: "Domains", render: (r) => (r.domains as string[]).join(", ") },
    { key: "isActive", label: "Status", render: (r) => pubBadge(r.isActive, "Active", "Off") },
  ],
  publishKey: "isActive",
  defaults: { isActive: true },
  fields: [
    { name: "name", label: "Provider name", type: "text", required: true },
    { name: "domains", label: "Domain rules", type: "tags", hint: "e.g. coursera.org, linkedin.com/learning", required: true },
    { name: "logoUrl", label: "Logo", type: "media", folder: "logos" },
    { name: "isActive", label: "Active", type: "checkbox" },
  ],
};
