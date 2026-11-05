const monthYear = new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });
const fullDate = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export const fmtMonth = (d?: string | null) => (d ? monthYear.format(new Date(d)) : null);
export const fmtDate = (d?: string | null) => (d ? fullDate.format(new Date(d)) : null);

export function fmtRange(start?: string | null, end?: string | null, current?: boolean) {
  const s = fmtMonth(start);
  const e = current ? "Present" : fmtMonth(end);
  if (s && e) return `${s} – ${e}`;
  if (s) return s;
  if (current) return "Current";
  return e ?? null;
}

export const STATUS_LABEL: Record<string, string> = {
  completed: "Completed",
  "in-development": "In development",
  ongoing: "Ongoing",
  upcoming: "Upcoming",
};

export function fmtBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

/** Internal path → router link, external → new tab. */
export const isExternal = (href: string) => /^(https?:)?\/\//.test(href) || href.startsWith("mailto:");
/** API-served links (CV download) must be real page loads, not client routes. */
export const isServerPath = (href: string) => href.startsWith("/api/") || href.startsWith("/uploads/");
