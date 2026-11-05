import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ErrorState, Spinner } from "../components/ui";
import { api, errorMessage, fieldErrors } from "../lib/api";
import { AdminPageHeader } from "./AdminLayout";
import { FormFields, initialValues, serialize, type FieldDef } from "./fields";
import { useToast } from "./ResourcePage";

const SECTION_KEYS = [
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
];

const TABS: { key: string; label: string; intro: string; fields: FieldDef[] }[] = [
  {
    key: "profile",
    label: "Profile",
    intro: "Your name, headline and contact details — used across the site, metadata and social previews.",
    fields: [
      { name: "fullName", label: "Full name", type: "text", required: true },
      { name: "brandName", label: "Brand name", type: "text", required: true },
      { name: "brandIdentity", label: "Brand identity", type: "text", placeholder: "Eng. Bidaaye" },
      { name: "location", label: "Location", type: "text" },
      {
        name: "headline",
        label: "Official professional headline",
        type: "text",
        required: true,
        wide: true,
        hint: "Shown on the homepage, About, footer and in search/social previews.",
      },
      { name: "tagline", label: "Tagline", type: "text" },
      { name: "secondaryStatement", label: "Secondary statement", type: "text" },
      { name: "shortBio", label: "Short biography", type: "textarea", hint: "Used on the homepage." },
      { name: "photoUrl", label: "Profile photo", type: "media", folder: "profile" },
      { name: "altPhotoUrl", label: "Alternative photo", type: "media", folder: "profile" },
      {
        name: "emails",
        label: "Public email addresses",
        type: "objectList",
        fields: [
          { name: "label", label: "Label", type: "text" },
          { name: "email", label: "Email", type: "text" },
        ],
      },
      { name: "phone", label: "Phone (optional)", type: "text", hint: "Leave empty to keep it off the site." },
    ],
  },
  {
    key: "homepage",
    label: "Homepage",
    intro: "Hero text, rotating titles, buttons and which sections appear in what order.",
    fields: [
      { name: "greeting", label: "Greeting", type: "text", required: true },
      {
        name: "heroVisual",
        label: "Hero visual",
        type: "select",
        required: true,
        options: [
          { value: "neural", label: "Neural network" },
          { value: "nodes", label: "Connected nodes" },
          { value: "grid", label: "Data grid" },
        ],
      },
      { name: "description", label: "Supporting description", type: "textarea", wide: true },
      {
        name: "rotatingTitles",
        label: "Rotating titles",
        type: "objectList",
        hint: "Shown in order, about 3 seconds each. Emphasised titles are larger and blue.",
        fields: [
          { name: "text", label: "Title", type: "text" },
          { name: "emphasis", label: "Emphasise", type: "checkbox" },
        ],
        newItem: () => ({ text: "", emphasis: false }),
      },
      {
        name: "primaryCta",
        label: "Primary button",
        type: "objectList",
        hint: "Keep exactly one item.",
        fields: [
          { name: "label", label: "Label", type: "text" },
          { name: "href", label: "Link", type: "text" },
        ],
      },
      {
        name: "secondaryCta",
        label: "Secondary button",
        type: "objectList",
        hint: "Keep exactly one item.",
        fields: [
          { name: "label", label: "Label", type: "text" },
          { name: "href", label: "Link", type: "text" },
        ],
      },
      {
        name: "showCvButton",
        label: "Show “Download My CV” button",
        type: "checkbox",
        hint: "Only appears when a current CV is uploaded.",
      },
      {
        name: "sections",
        label: "Homepage sections",
        type: "objectList",
        hint: "Reorder with the arrows. Sections with no published content are hidden automatically.",
        fields: [
          { name: "key", label: "Section", type: "select", options: SECTION_KEYS, required: true },
          { name: "title", label: "Heading", type: "text" },
          { name: "enabled", label: "Enabled", type: "checkbox" },
        ],
        newItem: () => ({ key: "projects", title: "", enabled: true }),
      },
    ],
  },
  {
    key: "pillars",
    label: "Pillars",
    intro: "Your three professional pillars. The primary pillar gets the strongest visual emphasis.",
    fields: [
      {
        name: "items",
        label: "Pillars",
        type: "objectList",
        fields: [
          { name: "title", label: "Title", type: "text" },
          { name: "tagline", label: "Tagline", type: "text" },
          { name: "icon", label: "Icon", type: "icon" },
          { name: "primary", label: "Primary pillar", type: "checkbox" },
          { name: "description", label: "Description", type: "textarea" },
          { name: "focus", label: "Focus areas", type: "tags" },
        ],
        newItem: () => ({ title: "", tagline: "", icon: "", primary: false, description: "", focus: [] }),
      },
    ],
  },
  {
    key: "about",
    label: "About",
    intro: "Content of the About page. Markdown is supported in the long text fields.",
    fields: [
      { name: "biography", label: "Professional biography", type: "markdown" },
      { name: "careerJourney", label: "Career journey", type: "markdown" },
      { name: "technicalInterests", label: "Technical interests", type: "tags" },
      {
        name: "currentLearning",
        label: "Current learning journey",
        type: "objectList",
        fields: [
          { name: "title", label: "Topic", type: "text" },
          { name: "status", label: "Status", type: "select", options: ["In progress", "Planned", "Completed"] },
          { name: "note", label: "Note", type: "text", wide: true },
        ],
        newItem: () => ({ title: "", status: "Planned", note: "" }),
      },
      { name: "objectives", label: "Career objectives", type: "lines" },
      {
        name: "values",
        label: "Professional values",
        type: "objectList",
        fields: [
          { name: "title", label: "Value", type: "text" },
          { name: "description", label: "Description", type: "text" },
        ],
      },
      { name: "ambitions", label: "Future ambitions", type: "markdown" },
    ],
  },
  {
    key: "availability",
    label: "Availability",
    intro: "Shown on the homepage hero and the Work With Me page.",
    fields: [
      {
        name: "status",
        label: "Status",
        type: "select",
        required: true,
        options: [
          { value: "available", label: "Available" },
          { value: "limited", label: "Limited availability" },
          { value: "unavailable", label: "Not available" },
        ],
      },
      { name: "message", label: "Message", type: "text", wide: true },
      { name: "openTo", label: "Open to", type: "tags" },
    ],
  },
  {
    key: "seo",
    label: "SEO & sharing",
    intro: "Search and social-sharing defaults. Projects and articles add their own titles and images.",
    fields: [
      {
        name: "siteUrl",
        label: "Site URL",
        type: "text",
        placeholder: "https://bidaaye.com",
        hint: "Used for canonical links and the sitemap.",
      },
      { name: "defaultTitle", label: "Default page title", type: "text", required: true, maxLength: 100 },
      { name: "titleTemplate", label: "Title template", type: "text", required: true, hint: "%s is replaced by the page title." },
      { name: "twitterHandle", label: "X / Twitter handle", type: "text" },
      { name: "description", label: "Default description", type: "textarea", required: true, maxLength: 200 },
      { name: "keywords", label: "Keywords", type: "tags" },
      { name: "ogImage", label: "Social sharing image (1200×630)", type: "media", folder: "seo" },
    ],
  },
  {
    key: "footer",
    label: "Footer",
    intro: "Footer text. Footer links are managed under Navigation.",
    fields: [
      { name: "text", label: "Footer text", type: "text", wide: true },
      { name: "copyright", label: "Copyright line", type: "text", wide: true },
      { name: "showSocial", label: "Show social links", type: "checkbox" },
    ],
  },
];

// CTA objects are edited as one-item lists for a consistent UI; convert at the edges.
const ctaKeys = ["primaryCta", "secondaryCta"];
const toForm = (key: string, v: Record<string, unknown> = {}) =>
  key === "homepage" ? { ...v, ...Object.fromEntries(ctaKeys.map((k) => [k, v[k] ? [v[k]] : [{ label: "", href: "/" }]])) } : v;
const fromForm = (key: string, v: Record<string, unknown>) =>
  key === "homepage" ? { ...v, ...Object.fromEntries(ctaKeys.map((k) => [k, (v[k] as unknown[])?.[0] ?? null])) } : v;

export function SettingsAdmin() {
  const [params, setParams] = useSearchParams();
  const tab = TABS.find((t) => t.key === params.get("tab")) ?? TABS[0];
  const q = useQuery({ queryKey: ["admin", "settings"], queryFn: () => api<Record<string, Record<string, unknown>>>("/admin/settings") });
  return (
    <div>
      <AdminPageHeader title="Homepage & profile" intro="Everything here updates the public site immediately after saving." />
      <div className="mb-6 flex gap-1 overflow-x-auto rounded-xl bg-bg p-1 ring-1 ring-line" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.key}
            role="tab"
            aria-selected={t.key === tab.key}
            className={`shrink-0 rounded-lg px-4 py-2 text-sm font-semibold ${t.key === tab.key ? "bg-brand text-white" : "text-muted hover:text-ink"}`}
            onClick={() => setParams({ tab: t.key })}
          >
            {t.label}
          </button>
        ))}
      </div>
      {q.isLoading && <Spinner />}
      {q.isError && <ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} />}
      {q.data && <SettingsForm key={tab.key} tab={tab} value={q.data[tab.key]} />}
    </div>
  );
}

function SettingsForm({ tab, value }: { tab: (typeof TABS)[number]; value?: Record<string, unknown> }) {
  const qc = useQueryClient();
  const start = useMemo(() => initialValues(tab.fields, toForm(tab.key, value)), [tab, value]);
  const [values, setValues] = useState(start);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const { toast, node } = useToast();
  // Reset the form when the saved settings change (React's "adjust state during render" pattern).
  const [loadedStart, setLoadedStart] = useState(start);
  if (start !== loadedStart) {
    setLoadedStart(start);
    setValues(start);
  }
  const dirty = JSON.stringify(values) !== JSON.stringify(start);

  async function save() {
    setBusy(true);
    setErrors({});
    try {
      await api(`/admin/settings/${tab.key}`, { method: "PUT", body: fromForm(tab.key, serialize(tab.fields, values)) });
      toast("Settings saved");
      qc.invalidateQueries({ queryKey: ["admin", "settings"] });
      qc.invalidateQueries({ queryKey: ["site"] });
      qc.invalidateQueries({ queryKey: ["public"] });
    } catch (e) {
      setErrors(fieldErrors(e));
      toast(errorMessage(e), "err");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="rounded-2xl border border-line bg-bg p-5 md:p-7"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <p className="mb-6 text-muted">{tab.intro}</p>
      <FormFields fields={tab.fields} values={values} onChange={(k, v) => setValues((s) => ({ ...s, [k]: v }))} errors={errors} />
      <div className="sticky bottom-0 -mx-5 mt-6 flex items-center gap-3 border-t border-line bg-bg px-5 pt-4 md:-mx-7 md:px-7">
        <button className="btn btn-primary" disabled={busy || !dirty}>
          {busy ? "Saving…" : "Save changes"}
        </button>
        {dirty && (
          <button type="button" className="btn btn-outline" onClick={() => setValues(start)}>
            Discard
          </button>
        )}
        {dirty && <span className="ml-auto text-sm text-muted">Unsaved changes</span>}
      </div>
      {node}
    </form>
  );
}
