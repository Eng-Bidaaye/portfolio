import { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { config } from "../config.js";
import { prisma } from "../db.js";
import { audit } from "../lib/audit.js";
import { ah, badRequest, clientIp, parse, unauthorized } from "../lib/http.js";
import { mailEnabled, sendMail } from "../lib/mailer.js";
import { hashPassword, hashToken, PASSWORD_MESSAGE, PASSWORD_RULE, randomToken, verifyPassword } from "../lib/security.js";
import { cookieOptions, requireAuth } from "../middleware/auth.js";

const router = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: config.isTest ? 1000 : 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many login attempts. Try again in 15 minutes." },
  skipSuccessfulRequests: true,
});
const resetLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: config.isTest ? 1000 : 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
});

// Pre-computed hash so failed lookups take the same time as real checks (prevents user enumeration).
const DUMMY_HASH = hashPassword(randomToken(16));

router.post(
  "/login",
  loginLimiter,
  ah(async (req, res) => {
    const { email, password } = parse(
      z.object({ email: z.string().trim().toLowerCase().email().max(200), password: z.string().min(1).max(200) }),
      req.body,
    );
    const user = await prisma.user.findUnique({ where: { email } });
    const ok = await verifyPassword(password, user?.passwordHash ?? (await DUMMY_HASH));
    if (!user || !ok || !user.isActive) {
      await audit(req, "login_failed", "Auth", null, email, user?.id);
      throw unauthorized("Invalid email or password");
    }
    const token = randomToken(32);
    const csrfToken = randomToken(24);
    await prisma.session.create({
      data: {
        tokenHash: hashToken(token),
        csrfToken,
        userId: user.id,
        ip: clientIp(req),
        userAgent: req.get("user-agent")?.slice(0, 300),
        expiresAt: new Date(Date.now() + config.SESSION_TTL_HOURS * 3600_000),
      },
    });
    await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    // housekeeping: drop this user's expired sessions
    await prisma.session.deleteMany({ where: { userId: user.id, expiresAt: { lt: new Date() } } });
    await audit(req, "login", "Auth", user.id, user.email, user.id);
    res.cookie(config.sessionCookie, token, cookieOptions());
    res.json({ user: { id: user.id, email: user.email, name: user.name, role: user.role }, csrfToken });
  }),
);

router.post(
  "/logout",
  ah(async (req, res) => {
    if (req.sessionId) {
      await prisma.session.delete({ where: { id: req.sessionId } }).catch(() => undefined);
      await audit(req, "logout", "Auth", req.user?.id);
    }
    res.clearCookie(config.sessionCookie, { ...cookieOptions(), maxAge: undefined });
    res.json({ ok: true });
  }),
);

// 200 with user:null when signed out, so public visitors don't see console errors.
router.get("/me", (req, res) => {
  res.set("Cache-Control", "no-store");
  if (!req.user) return res.json({ user: null, csrfToken: null });
  res.json({ user: req.user, csrfToken: req.csrfToken });
});

router.post(
  "/change-password",
  requireAuth,
  ah(async (req, res) => {
    const { currentPassword, newPassword } = parse(
      z.object({ currentPassword: z.string().min(1).max(200), newPassword: z.string().regex(PASSWORD_RULE, PASSWORD_MESSAGE) }),
      req.body,
    );
    const user = await prisma.user.findUniqueOrThrow({ where: { id: req.user!.id } });
    if (!(await verifyPassword(currentPassword, user.passwordHash))) throw badRequest("Current password is incorrect");
    await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(newPassword) } });
    await prisma.session.deleteMany({ where: { userId: user.id, NOT: { id: req.sessionId } } }); // sign out other devices
    await audit(req, "change_password", "Auth", user.id);
    res.json({ ok: true });
  }),
);

/**
 * Password reset. Always answers the same way (no account enumeration).
 * With SMTP configured, the link is emailed. Without SMTP, it is printed to the server log
 * (outside production only) — in production use `npm run admin:reset-password` on the server.
 */
router.post(
  "/forgot-password",
  resetLimiter,
  ah(async (req, res) => {
    const { email } = parse(z.object({ email: z.string().trim().toLowerCase().email().max(200) }), req.body);
    const user = await prisma.user.findUnique({ where: { email } });
    if (user?.isActive) {
      const token = randomToken(32);
      await prisma.passwordResetToken.create({
        data: { tokenHash: hashToken(token), userId: user.id, expiresAt: new Date(Date.now() + 30 * 60_000) },
      });
      const link = `${config.APP_URL}/admin/reset-password?token=${token}`;
      const sent = await sendMail(
        user.email,
        "BIDAAYE admin password reset",
        `Reset your password (valid 30 minutes):\n\n${link}\n\nIf you did not request this, ignore this email.`,
      );
      if (!sent && !config.isProd) console.log(`[password reset] ${user.email}: ${link}`);
      await audit(req, "reset_requested", "Auth", user.id, sent ? "emailed" : "not emailed", user.id);
    }
    res.json({ ok: true, delivery: mailEnabled() ? "email" : "server-log" });
  }),
);

router.post(
  "/reset-password",
  resetLimiter,
  ah(async (req, res) => {
    const { token, newPassword } = parse(
      z.object({ token: z.string().min(20).max(200), newPassword: z.string().regex(PASSWORD_RULE, PASSWORD_MESSAGE) }),
      req.body,
    );
    const row = await prisma.passwordResetToken.findUnique({ where: { tokenHash: hashToken(token) } });
    if (!row || row.usedAt || row.expiresAt < new Date()) throw badRequest("This reset link is invalid or has expired.");
    await prisma.$transaction([
      prisma.user.update({ where: { id: row.userId }, data: { passwordHash: await hashPassword(newPassword) } }),
      prisma.passwordResetToken.update({ where: { id: row.id }, data: { usedAt: new Date() } }),
      prisma.session.deleteMany({ where: { userId: row.userId } }),
    ]);
    await audit(req, "password_reset", "Auth", row.userId, undefined, row.userId);
    res.json({ ok: true });
  }),
);

export default router;
