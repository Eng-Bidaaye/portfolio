import crypto from "node:crypto";
import type { Request } from "express";
import { config } from "../config.js";
import { prisma } from "../db.js";
import { clientIp } from "./http.js";

const BOT_RE = /bot|crawler|spider|crawling|preview|slurp|headless|lighthouse|facebookexternalhit|curl|wget|python-requests/i;

/** Privacy-conscious visitor id: rotates daily, never stores IP or cookies. */
function visitorHash(req: Request, day = new Date()): string {
  const d = day.toISOString().slice(0, 10);
  return crypto
    .createHash("sha256")
    .update(`${config.ANALYTICS_SALT}|${d}|${clientIp(req)}|${req.get("user-agent") ?? ""}`)
    .digest("hex")
    .slice(0, 32);
}

function refDomain(referrer: string | undefined | null, ownHost?: string): string | null {
  if (!referrer) return null;
  try {
    const h = new URL(referrer).hostname.replace(/^www\./, "");
    if (ownHost && h === ownHost.replace(/^www\./, "")) return null;
    return h.slice(0, 120);
  } catch {
    return null;
  }
}

export const ANALYTICS_TYPES = ["pageview", "cv_download", "contact_submit", "project_view", "post_view"] as const;
type AnalyticsType = (typeof ANALYTICS_TYPES)[number];

export async function track(
  req: Request,
  type: AnalyticsType,
  opts: { path?: string | null; referrer?: string | null; meta?: Record<string, unknown> } = {},
) {
  const ua = req.get("user-agent") ?? "";
  if (BOT_RE.test(ua) || req.get("dnt") === "1") return false;
  await prisma.analyticsEvent.create({
    data: {
      type,
      path: opts.path?.slice(0, 300) ?? null,
      refDomain: refDomain(opts.referrer, req.hostname),
      visitorHash: visitorHash(req),
      meta: (opts.meta ?? undefined) as object | undefined,
    },
  });
  return true;
}
