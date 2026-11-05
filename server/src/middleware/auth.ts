import type { NextFunction, Request, Response } from "express";
import { config } from "../config.js";
import { prisma } from "../db.js";
import { forbidden, unauthorized } from "../lib/http.js";
import { hashToken, safeEqual } from "../lib/security.js";

type AuthUser = { id: string; email: string; name: string; role: "ADMIN" | "EDITOR" };

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
      sessionId?: string;
      csrfToken?: string;
    }
  }
}

export const cookieOptions = () => ({
  httpOnly: true,
  secure: config.isProd,
  sameSite: "strict" as const,
  path: "/",
  maxAge: config.SESSION_TTL_HOURS * 3600 * 1000,
});

/** Loads the session (if any) from the httpOnly cookie. Never throws. */
export async function loadSession(req: Request, _res: Response, next: NextFunction) {
  const token = req.cookies?.[config.sessionCookie];
  if (typeof token !== "string" || token.length < 20 || token.length > 200) return next();
  try {
    const s = await prisma.session.findUnique({
      where: { tokenHash: hashToken(token) },
      include: { user: true },
    });
    if (s && s.expiresAt > new Date() && s.user.isActive) {
      req.user = { id: s.user.id, email: s.user.email, name: s.user.name, role: s.user.role };
      req.sessionId = s.id;
      req.csrfToken = s.csrfToken;
    }
  } catch (e) {
    return next(e);
  }
  next();
}

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  if (!req.user) return next(unauthorized());
  next();
}

export const requireRole =
  (...roles: AuthUser["role"][]) =>
  (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(unauthorized());
    if (!roles.includes(req.user.role)) return next(forbidden());
    next();
  };

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * CSRF protection for authenticated, state-changing requests.
 * The session-bound token is returned by /api/auth/me and must be echoed in X-CSRF-Token.
 * (SameSite=strict cookies are a second layer.)
 */
export function csrfProtect(req: Request, _res: Response, next: NextFunction) {
  if (SAFE_METHODS.has(req.method) || !req.user) return next();
  const header = req.get("x-csrf-token") ?? "";
  if (!req.csrfToken || !safeEqual(header, req.csrfToken)) return next(forbidden("Invalid or missing CSRF token"));
  next();
}
