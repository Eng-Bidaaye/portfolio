import DOMPurify from "dompurify";
import { marked } from "marked";
import {
  AlertCircle,
  BarChart3,
  Bot,
  BrainCircuit,
  Code2,
  Database,
  FileText,
  Github,
  Globe,
  GraduationCap,
  HeartPulse,
  Hospital,
  Instagram,
  LifeBuoy,
  Linkedin,
  Loader2,
  Mail,
  MessageCircle,
  Network,
  Palette,
  Server,
  Sparkles,
  Twitter,
  Workflow,
  Youtube,
  Facebook,
  type LucideIcon,
} from "lucide-react";
import { useMemo, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { isExternal, isServerPath } from "../lib/format";

const ICONS: Record<string, LucideIcon> = {
  BrainCircuit,
  HeartPulse,
  Workflow,
  Code2,
  BarChart3,
  Server,
  Palette,
  Bot,
  Hospital,
  LifeBuoy,
  GraduationCap,
  Network,
  FileText,
  Database,
  Sparkles,
  Globe,
};
export const ICON_NAMES = Object.keys(ICONS);

export function Icon({ name, className = "size-5" }: { name?: string | null; className?: string }) {
  const C = (name && ICONS[name]) || Sparkles;
  return <C className={className} aria-hidden="true" />;
}

const SOCIAL: Record<string, LucideIcon> = {
  linkedin: Linkedin,
  github: Github,
  x: Twitter,
  facebook: Facebook,
  instagram: Instagram,
  youtube: Youtube,
  email: Mail,
  website: Globe,
  whatsapp: MessageCircle,
};
export function SocialIcon({ platform, className = "size-5" }: { platform: string; className?: string }) {
  const C = SOCIAL[platform] ?? Globe;
  return <C className={className} aria-hidden="true" />;
}

/** Internal routes use the router; external links open safely in a new tab; API paths do a real load. */
export function SmartLink({
  href,
  className,
  children,
  ...rest
}: {
  href: string;
  className?: string;
  children: ReactNode;
  "aria-label"?: string;
}) {
  if (isExternal(href))
    return (
      <a href={href} className={className} target={href.startsWith("mailto:") ? undefined : "_blank"} rel="noopener noreferrer" {...rest}>
        {children}
      </a>
    );
  if (isServerPath(href))
    return (
      <a href={href} className={className} {...rest}>
        {children}
      </a>
    );
  return (
    <Link to={href} className={className} {...rest}>
      {children}
    </Link>
  );
}

marked.setOptions({ gfm: true, breaks: false });
DOMPurify.addHook("afterSanitizeAttributes", (node) => {
  if (node.tagName === "A") {
    const href = node.getAttribute("href") ?? "";
    if (/^https?:\/\//.test(href)) {
      node.setAttribute("target", "_blank");
      node.setAttribute("rel", "noopener noreferrer");
    }
  }
  if (node.tagName === "IMG") node.setAttribute("loading", "lazy");
});

/** Markdown is sanitized with DOMPurify before rendering (no scripts, handlers or iframes). */
export function Markdown({ source, className = "prose-bid" }: { source?: string | null; className?: string }) {
  const html = useMemo(
    () =>
      DOMPurify.sanitize(marked.parse(source ?? "", { async: false }) as string, {
        USE_PROFILES: { html: true },
        FORBID_TAGS: ["style", "iframe", "form", "input"],
      }),
    [source],
  );
  return <div className={className} dangerouslySetInnerHTML={{ __html: html }} />;
}

export function Spinner({ label = "Loading" }: { label?: string }) {
  return (
    <div role="status" className="flex items-center gap-2 py-10 text-muted">
      <Loader2 className="size-5 animate-spin" aria-hidden="true" />
      <span>{label}…</span>
    </div>
  );
}

export function ErrorState({ message = "This content couldn't be loaded.", onRetry }: { message?: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface p-5 text-ink">
      <AlertCircle className="size-5 text-danger" aria-hidden="true" />
      <span>{message}</span>
      {onRetry && (
        <button className="btn btn-outline btn-sm" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-line p-8 text-center">
      <p className="font-display text-lg font-bold">{title}</p>
      {children && <div className="mt-2 text-muted">{children}</div>}
    </div>
  );
}

export function PageHeader({ title, intro, children }: { title: string; intro?: ReactNode; children?: ReactNode }) {
  return (
    <header className="portfolio-page-header border-b border-line bg-surface">
      <div className="wrap py-12 md:py-16">
        <div aria-hidden="true" className="mb-5 h-1 w-10 rounded-full bg-accent" />
        <h1 className="display text-3xl [overflow-wrap:anywhere] md:text-5xl">{title}</h1>
        {intro && <p className="mt-4 max-w-2xl text-lg text-muted">{intro}</p>}
        {children}
      </div>
    </header>
  );
}

export function SectionTitle({ title, intro, action }: { title: string; intro?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h2 className="text-2xl font-extrabold md:text-3xl">{title}</h2>
        {intro && <p className="mt-2 max-w-2xl text-muted">{intro}</p>}
      </div>
      {action}
    </div>
  );
}
