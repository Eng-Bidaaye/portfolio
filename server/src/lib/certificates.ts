/**
 * Certificate URL recognition and verification-status rules.
 *
 * - Detection is purely domain/path based against a configurable registry (DB table
 *   CertificateProvider). No scraping, no login bypass, no network calls.
 * - A URL being present NEVER makes a certificate "VERIFIED". Only an ADMIN confirming it does.
 */

export type ProviderEntry = { name: string; domains: string[] };

/** Default registry; seeded into the DB and used as a fallback when the DB list is empty. */
export const DEFAULT_PROVIDERS: ProviderEntry[] = [
  { name: "Coursera", domains: ["coursera.org"] },
  { name: "Udemy", domains: ["udemy.com", "ude.my"] },
  { name: "edX", domains: ["edx.org", "credentials.edx.org"] },
  { name: "Google", domains: ["credentials.google.com", "grow.google", "skillshop.credential.net"] },
  {
    name: "Google Cloud",
    domains: ["cloud.google.com", "googlecloud.credential.net", "partner.cloudskillsboost.google", "cloudskillsboost.google"],
  },
  { name: "Microsoft Learn", domains: ["learn.microsoft.com"] },
  { name: "IBM SkillsBuild", domains: ["skillsbuild.org"] },
  { name: "IBM (Credly)", domains: ["credly.com/badges"] },
  { name: "Credly", domains: ["credly.com"] },
  { name: "LinkedIn Learning", domains: ["linkedin.com/learning"] },
  { name: "AWS Training", domains: ["aws.amazon.com/training", "skillbuilder.aws", "explore.skillbuilder.aws"] },
  { name: "Cisco Networking Academy", domains: ["netacad.com"] },
  { name: "freeCodeCamp", domains: ["freecodecamp.org"] },
  { name: "Alison", domains: ["alison.com"] },
  { name: "FutureLearn", domains: ["futurelearn.com"] },
  { name: "DataCamp", domains: ["datacamp.com"] },
  { name: "Kaggle", domains: ["kaggle.com"] },
  { name: "DHIS2 Academy", domains: ["academy.dhis2.org", "dhis2.org"] },
  { name: "Accredible", domains: ["credential.net", "accredible.com"] },
];

type DetectResult =
  | { valid: false; error: string }
  | {
      valid: true;
      normalizedUrl: string;
      domain: string;
      provider: string | null; // null when not recognized → admin enters it manually
      matchedRule: string | null;
    };

const MAX_URL_LENGTH = 2048;

function normalizeUrl(raw: string): URL | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > MAX_URL_LENGTH) return null;
  let u: URL;
  try {
    u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null; // blocks javascript:, data:, file:
  if (u.username || u.password) return null;
  const host = u.hostname.toLowerCase();
  // must look like a public hostname (has a dot, not an IP, not localhost)
  if (!host.includes(".") || host === "localhost" || /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(":")) return null;
  u.hash = "";
  return u;
}

/** Matches "example.com" (incl. subdomains) or "example.com/path" prefix rules. Longest rule wins. */
export function detectProvider(rawUrl: string, registry: ProviderEntry[] = DEFAULT_PROVIDERS): DetectResult {
  const u = normalizeUrl(rawUrl);
  if (!u) return { valid: false, error: "Enter a valid public http(s) URL." };
  const host = u.hostname.toLowerCase().replace(/^www\./, "");
  const pathLower = u.pathname.toLowerCase();

  let best: { provider: string; rule: string } | null = null;
  for (const p of registry) {
    for (const rule of p.domains) {
      const [ruleHost, ...rest] = rule
        .toLowerCase()
        .replace(/^www\./, "")
        .split("/");
      const rulePath = rest.length ? `/${rest.join("/")}` : "";
      const hostMatches = host === ruleHost || host.endsWith(`.${ruleHost}`);
      const pathMatches = !rulePath || pathLower === rulePath || pathLower.startsWith(`${rulePath}/`);
      if (hostMatches && pathMatches && (!best || rule.length > best.rule.length)) {
        best = { provider: p.name, rule };
      }
    }
  }
  return {
    valid: true,
    normalizedUrl: u.toString(),
    domain: host,
    provider: best?.provider ?? null,
    matchedRule: best?.rule ?? null,
  };
}

type VerificationStatus = "VERIFIED" | "LINK_AVAILABLE" | "PENDING" | "EXPIRED" | "NO_LINK";

/**
 * Decides the stored status.
 * - EXPIRED whenever expiryDate is in the past (overrides everything).
 * - VERIFIED only when `requested === "VERIFIED"` AND the actor is an ADMIN,
 *   or when it was already verified and the credential links did not change.
 * - PENDING when explicitly requested.
 * - Otherwise LINK_AVAILABLE if any link exists, else NO_LINK.
 */
export function resolveVerificationStatus(input: {
  requested?: VerificationStatus | null;
  actorIsAdmin: boolean;
  credentialUrl?: string | null;
  verificationUrl?: string | null;
  expiryDate?: Date | null;
  previous?: { status: VerificationStatus; credentialUrl?: string | null; verificationUrl?: string | null } | null;
  now?: Date;
}): VerificationStatus {
  const now = input.now ?? new Date();
  if (input.expiryDate && input.expiryDate.getTime() < now.getTime()) return "EXPIRED";

  const hasLink = Boolean(input.credentialUrl || input.verificationUrl);
  const linksUnchanged =
    !!input.previous &&
    (input.previous.credentialUrl ?? null) === (input.credentialUrl ?? null) &&
    (input.previous.verificationUrl ?? null) === (input.verificationUrl ?? null);

  if (input.requested === "VERIFIED") {
    if (input.actorIsAdmin) return "VERIFIED";
    if (input.previous?.status === "VERIFIED" && linksUnchanged) return "VERIFIED";
    return hasLink ? "LINK_AVAILABLE" : "PENDING";
  }
  if (input.requested === undefined && input.previous?.status === "VERIFIED" && linksUnchanged) return "VERIFIED";
  if (input.requested === "PENDING") return "PENDING";
  return hasLink ? "LINK_AVAILABLE" : "NO_LINK";
}
