import {
  BadgeCheck,
  CalendarDays,
  Clock,
  ExternalLink,
  FileText,
  Github,
  Link2,
  Lock,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  ShieldQuestion,
} from "lucide-react";
import { Link } from "react-router-dom";
import { fmtDate, fmtMonth, fmtRange, STATUS_LABEL } from "../lib/format";
import type { Certificate, EventItem, Experience, Post, Project, Service, VerificationStatus } from "../lib/types";
import { PixelCover } from "./HeroVisual";
import { Icon } from "./ui";

export function ProjectCard({ p, large = false }: { p: Project; large?: boolean }) {
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-2xl border border-line bg-bg transition-colors hover:border-brand">
      <div
        className={`overflow-hidden ${p.coverImage ? (large ? "aspect-[16/8]" : "aspect-[16/9]") : large ? "aspect-[16/5]" : "aspect-[16/6]"}`}
      >
        {p.coverImage ? (
          <img
            src={p.coverImage}
            alt=""
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <PixelCover seed={p.slug} />
        )}
      </div>
      <div className="flex flex-1 flex-col p-5">
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
          <span className="font-medium text-brand-ink">{p.category}</span>
          {p.status !== "completed" && <span className="chip !py-0.5">{STATUS_LABEL[p.status]}</span>}
          {p.isConfidential && (
            <span className="inline-flex items-center gap-1" title="Details limited to protect confidential systems">
              <Lock className="size-3.5" aria-hidden="true" /> Confidential
            </span>
          )}
        </div>
        <h3 className={`mt-2 font-bold ${large ? "text-xl md:text-2xl" : "text-lg"}`}>
          <Link to={`/projects/${p.slug}`} className="after:absolute after:inset-0 focus-visible:outline-none">
            {p.title}
          </Link>
        </h3>
        <p className="mt-2 line-clamp-3 text-muted">{p.summary}</p>
        {p.technologies.length > 0 && (
          <ul className="mt-auto flex flex-wrap gap-1.5 pt-4" aria-label="Technologies">
            {p.technologies.slice(0, 5).map((t) => (
              <li key={t} className="rounded-md bg-surface-2 px-2 py-0.5 text-xs font-medium">
                {t}
              </li>
            ))}
          </ul>
        )}
      </div>
    </article>
  );
}

const STATUS: Record<VerificationStatus, { label: string; cls: string; Icon: typeof ShieldCheck }> = {
  VERIFIED: { label: "Verified", cls: "text-ok", Icon: ShieldCheck },
  LINK_AVAILABLE: { label: "Verification link available", cls: "text-brand-ink", Icon: Link2 },
  PENDING: { label: "Pending verification", cls: "text-warn", Icon: ShieldQuestion },
  EXPIRED: { label: "Expired", cls: "text-danger", Icon: ShieldAlert },
  NO_LINK: { label: "No verification link", cls: "text-muted", Icon: ShieldQuestion },
};

export function VerificationBadge({ status }: { status: VerificationStatus }) {
  const s = STATUS[status];
  return (
    <span className={`inline-flex items-center gap-1 text-sm font-medium ${s.cls}`}>
      <s.Icon className="size-4" aria-hidden="true" />
      {s.label}
    </span>
  );
}

export function CertificateCard({ c, onPreview }: { c: Certificate; onPreview?: (c: Certificate) => void }) {
  const hasPreview = !!(c.certificateImage || c.certificatePdf);
  return (
    <article className="flex flex-col rounded-2xl border border-line bg-bg p-5">
      <div className="flex gap-4">
        {c.certificateImage ? (
          <button
            onClick={() => onPreview?.(c)}
            className="shrink-0 overflow-hidden rounded-lg border border-line"
            aria-label={`Preview ${c.title}`}
          >
            <img src={c.certificateImage} alt="" loading="lazy" className="h-16 w-24 object-cover" />
          </button>
        ) : (
          <div className="grid h-16 w-16 shrink-0 place-items-center rounded-lg bg-surface-2 text-brand-ink">
            <BadgeCheck className="size-7" aria-hidden="true" />
          </div>
        )}
        <div className="min-w-0">
          <h3 className="text-base font-bold leading-snug">{c.title}</h3>
          <p className="mt-1 text-sm text-muted">
            {c.issuer}
            {c.provider && c.provider !== c.issuer ? `, via ${c.provider}` : ""}
          </p>
        </div>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
        {c.issueDate && (
          <>
            <dt className="text-muted">Issued</dt>
            <dd>{fmtMonth(c.issueDate)}</dd>
          </>
        )}
        {c.expiryDate && (
          <>
            <dt className="text-muted">Expires</dt>
            <dd>{fmtMonth(c.expiryDate)}</dd>
          </>
        )}
        {c.credentialId && (
          <>
            <dt className="text-muted">Credential ID</dt>
            <dd className="break-all">{c.credentialId}</dd>
          </>
        )}
      </dl>
      {c.skills.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Skills">
          {c.skills.slice(0, 6).map((s) => (
            <li key={s} className="rounded-md bg-surface-2 px-2 py-0.5 text-xs">
              {s}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-auto pt-4">
        <VerificationBadge status={c.verificationStatus} />
        <div className="mt-3 flex flex-wrap gap-2">
          {c.credentialUrl && (
            <a href={c.credentialUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-sm">
              View Certificate <ExternalLink className="size-3.5" aria-hidden="true" />
            </a>
          )}
          {c.verificationUrl && (
            <a href={c.verificationUrl} target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-sm">
              Verify Credential <ExternalLink className="size-3.5" aria-hidden="true" />
            </a>
          )}
          {hasPreview && onPreview && (
            <button onClick={() => onPreview(c)} className="btn btn-ghost btn-sm">
              <FileText className="size-4" aria-hidden="true" /> Preview
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

export function Timeline({ items, compact = false }: { items: Experience[]; compact?: boolean }) {
  return (
    <ol className="relative ml-2 border-l-2 border-line">
      {items.map((e) => (
        <li key={e.id} className="relative pb-10 pl-7 last:pb-0">
          <span
            className={`absolute -left-[9px] top-1.5 size-4 rounded-[4px] ${e.isCurrent ? "bg-accent" : "bg-brand"}`}
            aria-hidden="true"
          />
          <p className="text-sm font-medium text-muted">
            {fmtRange(e.startDate, e.endDate, e.isCurrent)}
            {e.isCurrent && <span className="ml-2 rounded-sm bg-accent/15 px-1.5 py-0.5 text-xs font-semibold text-ink">Current role</span>}
          </p>
          <h3 className="mt-1 text-xl font-bold">{e.position}</h3>
          <p className="font-medium text-brand-ink">{e.organization}</p>
          {(e.location || e.employmentType) && (
            <p className="mt-1 flex flex-wrap gap-x-3 text-sm text-muted">
              {e.employmentType && <span>{e.employmentType}</span>}
              {e.location && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="size-3.5" aria-hidden="true" />
                  {e.location}
                </span>
              )}
            </p>
          )}
          {e.summary && <p className="mt-3 max-w-3xl">{e.summary}</p>}
          {!compact && e.responsibilities.length > 0 && (
            <>
              <h4 className="mt-4 text-sm font-bold">Responsibilities</h4>
              <ul className="mt-2 max-w-3xl list-disc space-y-1 pl-5 marker:text-brand">
                {e.responsibilities.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </>
          )}
          {!compact && e.achievements.length > 0 && (
            <>
              <h4 className="mt-4 text-sm font-bold">Achievements</h4>
              <ul className="mt-2 max-w-3xl list-disc space-y-1 pl-5 marker:text-accent">
                {e.achievements.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </>
          )}
          {e.skills.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Skills used">
              {e.skills.map((s) => (
                <li key={s} className="chip">
                  {s}
                </li>
              ))}
            </ul>
          )}
          {!compact && e.relatedProjects.length > 0 && (
            <p className="mt-3 text-sm">
              Related:{" "}
              {e.relatedProjects.map((slug, i) => (
                <span key={slug}>
                  {i > 0 && ", "}
                  <Link to={`/projects/${slug}`} className="link">
                    {slug.replace(/-/g, " ")}
                  </Link>
                </span>
              ))}
            </p>
          )}
        </li>
      ))}
    </ol>
  );
}

export function PostCard({ p }: { p: Post }) {
  return (
    <article className="group relative flex flex-col">
      <div className="aspect-[16/9] overflow-hidden rounded-xl border border-line">
        {p.coverImage ? (
          <img src={p.coverImage} alt="" loading="lazy" className="h-full w-full object-cover" />
        ) : (
          <PixelCover seed={p.slug} />
        )}
      </div>
      <p className="mt-4 flex flex-wrap items-center gap-x-3 text-sm text-muted">
        <span className="font-medium text-brand-ink">{p.category}</span>
        {p.publishedAt && <time dateTime={p.publishedAt}>{fmtDate(p.publishedAt)}</time>}
        <span className="inline-flex items-center gap-1">
          <Clock className="size-3.5" aria-hidden="true" />
          {p.readingMinutes} min read
        </span>
      </p>
      <h3 className="mt-1.5 text-lg font-bold group-hover:text-brand-ink">
        <Link to={`/blog/${p.slug}`} className="after:absolute after:inset-0">
          {p.title}
        </Link>
      </h3>
      {p.excerpt && <p className="mt-1.5 line-clamp-3 text-muted">{p.excerpt}</p>}
    </article>
  );
}

export function ServiceCard({ s, detailed = false }: { s: Service; detailed?: boolean }) {
  return (
    <article className="flex flex-col rounded-2xl border border-line bg-bg p-6">
      <div className="flex items-start justify-between gap-3">
        <span className="grid size-11 place-items-center rounded-lg bg-brand/10 text-brand-ink">
          <Icon name={s.icon} className="size-6" />
        </span>
        {s.availability === "developing" && <span className="chip">Developing capability</span>}
      </div>
      <h3 className="mt-4 text-lg font-bold">{s.title}</h3>
      <p className="mt-2 text-muted">{s.description}</p>
      {detailed && (
        <>
          {s.problem && (
            <p className="mt-4">
              <span className="font-semibold">The problem: </span>
              {s.problem}
            </p>
          )}
          {s.deliverables.length > 0 && (
            <>
              <h4 className="mt-4 text-sm font-bold">You receive</h4>
              <ul className="mt-1.5 list-disc space-y-1 pl-5 marker:text-brand">
                {s.deliverables.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
            </>
          )}
          {s.benefits.length > 0 && (
            <>
              <h4 className="mt-4 text-sm font-bold">Benefits</h4>
              <ul className="mt-1.5 list-disc space-y-1 pl-5 marker:text-accent">
                {s.benefits.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
            </>
          )}
          {s.technologies.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Technologies">
              {s.technologies.map((t) => (
                <li key={t} className="rounded-md bg-surface-2 px-2 py-0.5 text-xs font-medium">
                  {t}
                </li>
              ))}
            </ul>
          )}
          <div className="mt-auto pt-5">
            <Link to={`/hire?service=${encodeURIComponent(s.title)}`} className="btn btn-outline btn-sm">
              Ask about this service
            </Link>
          </div>
        </>
      )}
    </article>
  );
}

export function EventCard({ e }: { e: EventItem }) {
  return (
    <article className="group relative grid gap-4 rounded-2xl border border-line bg-bg p-5 sm:grid-cols-[9rem_1fr]">
      <div className="aspect-[4/3] overflow-hidden rounded-lg sm:aspect-square">
        {e.images[0] ? (
          <img src={e.images[0]} alt="" loading="lazy" className="h-full w-full object-cover" />
        ) : (
          <PixelCover seed={e.slug} />
        )}
      </div>
      <div>
        <p className="flex flex-wrap items-center gap-x-3 text-sm text-muted">
          <span className="font-medium text-brand-ink">{e.category}</span>
          {e.status === "upcoming" && <span className="chip !py-0.5">Upcoming</span>}
        </p>
        <h3 className="mt-1 text-lg font-bold group-hover:text-brand-ink">
          <Link to={`/events/${e.slug}`} className="after:absolute after:inset-0">
            {e.title}
          </Link>
        </h3>
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
          {e.date && (
            <span className="inline-flex items-center gap-1">
              <CalendarDays className="size-4" aria-hidden="true" />
              {fmtDate(e.date)}
            </span>
          )}
          {e.location && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-4" aria-hidden="true" />
              {e.location}
            </span>
          )}
        </p>
        {e.role && (
          <p className="mt-2 text-sm">
            <span className="font-semibold">My role:</span> {e.role}
          </p>
        )}
      </div>
    </article>
  );
}

export function RepoLinks({ p }: { p: Project }) {
  if (p.isConfidential)
    return (
      <p className="flex items-start gap-2 rounded-lg bg-surface-2 p-3 text-sm">
        <Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        This work involves government or healthcare systems. Source code, internal configuration and patient data are not shared publicly.
      </p>
    );
  if (!p.githubUrl && !p.liveUrl) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {p.liveUrl && (
        <a href={p.liveUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-sm">
          Live demo <ExternalLink className="size-3.5" aria-hidden="true" />
        </a>
      )}
      {p.githubUrl && (
        <a href={p.githubUrl} target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-sm">
          <Github className="size-4" aria-hidden="true" /> Repository
        </a>
      )}
    </div>
  );
}
