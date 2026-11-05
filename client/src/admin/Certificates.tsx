import { CheckCircle2, Link2, Loader2, ShieldCheck, ShieldOff, Wand2 } from "lucide-react";
import { useState } from "react";
import { CertificateCard, VerificationBadge } from "../components/cards";
import { api, errorMessage } from "../lib/api";
import { fmtMonth } from "../lib/format";
import type { Certificate } from "../lib/types";
import { useAuth } from "./auth";
import { certCategoriesCfg, providersCfg } from "./configs";
import { serialize } from "./fields";
import { ResourcePage, type ResourceConfig, type Row } from "./ResourcePage";

type Detect = {
  valid: boolean;
  error?: string;
  normalizedUrl?: string;
  domain?: string;
  provider?: string | null;
  duplicate?: { id: string; title: string } | null;
};

function UrlDetector({ values, set, record }: { values: Row; set: (k: string, v: unknown) => void; record: Row | null }) {
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<Detect | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function detect() {
    if (!url.trim()) return;
    setBusy(true);
    setErr(null);
    try {
      const r = await api<Detect>("/admin/certificates/detect", {
        body: { url, credentialId: values.credentialId || undefined, issuer: values.issuer || undefined, excludeId: record?.id },
      });
      setRes(r);
      if (r.valid) {
        set("credentialUrl", r.normalizedUrl);
        if (!values.provider && r.provider) set("provider", r.provider);
        if (!values.issuer && r.provider) set("issuer", r.provider);
      }
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mb-6 rounded-xl border border-brand/30 bg-brand/5 p-4">
      <label htmlFor="cert-url" className="label flex items-center gap-2">
        <Wand2 className="size-4 text-brand-ink" aria-hidden="true" /> Paste a certificate URL
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          id="cert-url"
          className="field"
          placeholder="https://www.coursera.org/account/accomplishments/verify/…"
          value={url}
          onChange={(e) => {
            setUrl(e.target.value);
            setRes(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              detect();
            }
          }}
          onPaste={(e) => {
            const t = e.clipboardData.getData("text");
            if (t) setTimeout(() => detect(), 0);
          }}
        />
        <button type="button" className="btn btn-primary" onClick={detect} disabled={busy || !url.trim()}>
          {busy ? <Loader2 className="size-4 animate-spin" /> : <Link2 className="size-4" />} Detect provider
        </button>
      </div>
      <p className="hint">
        The provider is recognised from the web address only. Nothing is fetched from the provider's site, and you can correct any field
        below.
      </p>
      {err && <p className="mt-2 text-sm text-danger">{err}</p>}
      {res && !res.valid && <p className="mt-2 text-sm font-medium text-danger">{res.error}</p>}
      {res?.valid && (
        <div className="mt-3 space-y-1 text-sm" role="status">
          <p className="flex items-center gap-2">
            <CheckCircle2 className="size-4 text-ok" aria-hidden="true" />
            {res.provider ? (
              <>
                Recognised <strong>{res.provider}</strong> ({res.domain}). Credential URL filled in.
              </>
            ) : (
              <>
                Valid link from <strong>{res.domain}</strong>, provider not in the registry. Enter the provider name manually.
              </>
            )}
          </p>
          {res.duplicate && <p className="font-medium text-warn">This URL is already used by “{res.duplicate.title}”.</p>}
        </div>
      )}
    </div>
  );
}

function CardPreview({ values, record }: { values: Row; record: Row | null }) {
  const [show, setShow] = useState(false);
  const preview = {
    ...(serialize(certFields, values) as Partial<Certificate>),
    id: "preview",
    verificationStatus: record?.verificationStatus ?? (values.credentialUrl || values.verificationUrl ? "LINK_AVAILABLE" : "NO_LINK"),
    skills: (values.skills as string[]) ?? [],
  } as Certificate;
  return (
    <div className="mb-6">
      <button type="button" className="btn btn-outline btn-sm" onClick={() => setShow((s) => !s)} aria-expanded={show}>
        {show ? "Hide public card preview" : "Preview public card"}
      </button>
      {show && (
        <div className="mt-3 max-w-sm">
          <CertificateCard c={preview} />
          <p className="hint">The final status is decided when you save.</p>
        </div>
      )}
    </div>
  );
}

const certFields: ResourceConfig["fields"] = [
  { name: "title", label: "Certificate title", type: "text", required: true },
  { name: "issuer", label: "Issuing organisation", type: "text", required: true },
  { name: "provider", label: "Learning platform / provider", type: "text", hint: "Filled automatically from the URL when recognised." },
  { name: "courseName", label: "Course name", type: "text" },
  { name: "credentialUrl", label: "Credential URL", type: "text", wide: true, hint: "Shown publicly as “View Certificate”." },
  {
    name: "verificationUrl",
    label: "Verification URL (optional)",
    type: "text",
    wide: true,
    hint: "Shown publicly as “Verify Credential”.",
  },
  { name: "credentialId", label: "Credential ID", type: "text" },
  { name: "categoryId", label: "Category", type: "relation", relation: { resource: "certificateCategories", labelKey: "name" } },
  { name: "issueDate", label: "Issue date", type: "date" },
  { name: "expiryDate", label: "Expiry date", type: "date" },
  {
    name: "verificationStatus",
    label: "Verification status",
    type: "select",
    options: [
      { value: "LINK_AVAILABLE", label: "Automatic: verification link available" },
      { value: "NO_LINK", label: "Automatic: no verification link" },
      { value: "EXPIRED", label: "Automatic: expired" },
      { value: "PENDING", label: "Pending verification" },
      { value: "VERIFIED", label: "Verified (admins only)" },
    ],
    hint: "Leave as None to set it automatically: “Link available” or “No link”. Only admins can mark a certificate Verified, and changing the URL removes it.",
  },
  { name: "certificateImage", label: "Certificate image", type: "media", folder: "certificates" },
  { name: "certificatePdf", label: "Certificate PDF", type: "media", accept: "document", folder: "certificates" },
  { name: "description", label: "Description", type: "textarea" },
  { name: "skills", label: "Skills acquired", type: "tags" },
  { name: "isFeatured", label: "Featured on homepage", type: "checkbox" },
  { name: "isPublished", label: "Published", type: "checkbox" },
  { name: "sortOrder", label: "Sort order", type: "number" },
];

export function CertificatesAdmin() {
  const { user } = useAuth();
  const [tab, setTab] = useState<"certs" | "cats" | "providers">("certs");
  const isAdmin = user?.role === "ADMIN";

  const cfg: ResourceConfig = {
    resource: "certificates",
    title: "Certifications",
    singular: "Certificate",
    intro:
      "Upload certificate images or PDFs, or paste the provider's URL. A certificate is only marked Verified after an admin confirms it.",
    columns: [
      { key: "title", label: "Certificate" },
      { key: "provider", label: "Provider", render: (r) => r.provider ?? r.issuer },
      { key: "issueDate", label: "Issued", render: (r) => fmtMonth(r.issueDate) ?? "—" },
      { key: "verificationStatus", label: "Verification", render: (r) => <VerificationBadge status={r.verificationStatus} /> },
      {
        key: "isPublished",
        label: "Visibility",
        render: (r) => (
          <span
            className={`rounded-md px-1.5 py-0.5 text-xs font-semibold ${r.isPublished ? "bg-ok/15 text-ok" : "bg-surface-2 text-ink"}`}
          >
            {r.isPublished ? "Published" : "Draft"}
          </span>
        ),
      },
    ],
    filters: [
      {
        key: "verificationStatus",
        label: "Verification",
        options: [
          { value: "VERIFIED", label: "Verified" },
          { value: "LINK_AVAILABLE", label: "Link available" },
          { value: "PENDING", label: "Pending" },
          { value: "EXPIRED", label: "Expired" },
          { value: "NO_LINK", label: "No link" },
        ],
      },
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
    allowDuplicateRetry: true,
    viewPath: (r) => (r.isPublished ? "/certifications" : null),
    defaults: { isPublished: false },
    fields: certFields,
    editorTop: (ctx) => (
      <>
        <UrlDetector {...ctx} />
        <CardPreview values={ctx.values} record={ctx.record} />
      </>
    ),
    rowActions: (r, refresh) =>
      isAdmin && r.verificationStatus !== "EXPIRED" ? (
        <button
          className={`btn btn-ghost btn-sm !px-2 ${r.verificationStatus === "VERIFIED" ? "text-ok" : "text-muted"}`}
          title={r.verificationStatus === "VERIFIED" ? "Remove verification" : "Mark as verified (you checked it with the issuer)"}
          aria-label={r.verificationStatus === "VERIFIED" ? "Remove verification" : "Mark as verified"}
          onClick={async () => {
            const verified = r.verificationStatus !== "VERIFIED";
            if (verified && !confirm(`Confirm you checked “${r.title}” with the issuer and it is genuine?`)) return;
            try {
              await api(`/admin/certificates/${r.id}/verify`, { body: { verified } });
              refresh();
            } catch (e) {
              alert(errorMessage(e));
            }
          }}
        >
          {r.verificationStatus === "VERIFIED" ? <ShieldCheck className="size-4" /> : <ShieldOff className="size-4" />}
        </button>
      ) : null,
  };

  return (
    <div>
      <div className="mb-6 flex gap-1 overflow-x-auto rounded-xl bg-bg p-1 shadow-sm ring-1 ring-line sm:w-fit" role="tablist">
        {(
          [
            ["certs", "Certificates"],
            ["cats", "Categories"],
            ["providers", "Provider registry"],
          ] as const
        )
          .filter(([k]) => k !== "providers" || isAdmin)
          .map(([k, l]) => (
            <button
              key={k}
              role="tab"
              aria-selected={tab === k}
              className={`flex-1 whitespace-nowrap rounded-lg px-4 py-2 text-sm font-semibold ${tab === k ? "bg-brand text-white" : "text-muted hover:text-ink"}`}
              onClick={() => setTab(k)}
            >
              {l}
            </button>
          ))}
      </div>
      {tab === "certs" && <ResourcePage key="c" cfg={cfg} />}
      {tab === "cats" && <ResourcePage key="k" cfg={certCategoriesCfg} />}
      {tab === "providers" && <ResourcePage key="p" cfg={providersCfg} />}
    </div>
  );
}
