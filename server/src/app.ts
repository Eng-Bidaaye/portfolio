import fs from "node:fs";
import path from "node:path";
import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { config } from "./config.js";
import { prisma } from "./db.js";
import { csrfProtect, loadSession } from "./middleware/auth.js";
import { errorHandler, notFoundHandler } from "./middleware/errors.js";
import adminRoutes from "./routes/admin/index.js";
import authRoutes from "./routes/auth.js";
import publicRoutes from "./routes/public.js";
import seoRoutes, { spaHandler } from "./routes/seo.js";

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  // Behind Nginx / Cloudflare: trust the first proxy hop so req.ip and secure cookies are correct.
  app.set("trust proxy", /^\d+$/.test(config.TRUST_PROXY) ? Number(config.TRUST_PROXY) : config.TRUST_PROXY);

  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: true,
        directives: {
          "default-src": ["'self'"],
          "script-src": ["'self'"],
          "style-src": ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
          "font-src": ["'self'", "https://fonts.gstatic.com", "data:"],
          "img-src": ["'self'", "data:", "blob:", "https:"],
          "frame-src": ["'self'"], // PDF previews of own uploads
          "connect-src": ["'self'"],
          "object-src": ["'none'"],
          "base-uri": ["'self'"],
          "form-action": ["'self'"],
          "frame-ancestors": ["'none'"],
          "upgrade-insecure-requests": config.isProd ? [] : null,
        },
      },
      crossOriginEmbedderPolicy: false,
      referrerPolicy: { policy: "strict-origin-when-cross-origin" },
      hsts: config.isProd ? { maxAge: 31536000, includeSubDomains: true } : false,
    }),
  );
  app.use((_req, res, next) => {
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=(), interest-cohort=()");
    next();
  });

  // In production the client is served from the same origin; CORS only matters for local dev.
  app.use(
    "/api",
    cors({
      origin: (origin, cb) => cb(null, !origin || config.corsOrigins.includes(origin)),
      credentials: true,
    }),
  );

  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: false, limit: "100kb" }));
  app.use(cookieParser());

  // Global API safety net (per-route limiters are stricter).
  app.use("/api", rateLimit({ windowMs: 60_000, limit: config.isTest ? 100000 : 300, standardHeaders: "draft-7", legacyHeaders: false }));

  app.get("/api/health", async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({ ok: true, db: "up" });
    } catch {
      res.status(503).json({ ok: false, db: "down" });
    }
  });

  app.use("/api", loadSession);
  // CSRF applies where the session grants privileges. Public endpoints (forms, analytics beacon)
  // never act with admin rights, so they're protected by validation and rate limits instead.
  app.use(["/api/admin", "/api/auth"], csrfProtect);
  app.use("/api/auth", authRoutes);
  app.use("/api/public", publicRoutes);
  app.use("/api/admin", adminRoutes);
  app.use("/api", notFoundHandler);

  // Public uploads (private ones live in a sibling folder that is never mounted here).
  fs.mkdirSync(config.publicUploadDir, { recursive: true });
  fs.mkdirSync(config.privateUploadDir, { recursive: true });
  app.use(
    "/uploads",
    express.static(config.publicUploadDir, {
      maxAge: "30d",
      immutable: true,
      index: false,
      dotfiles: "deny",
      setHeaders: (res, filePath) => {
        res.setHeader("X-Content-Type-Options", "nosniff");
        // Uploaded files can't run scripts, and may only be framed by this site (in-page PDF preview).
        res.setHeader(
          "Content-Security-Policy",
          "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; object-src 'self'; frame-ancestors 'self'",
        );
        res.setHeader("X-Frame-Options", "SAMEORIGIN");
        if (!/\.(jpe?g|png|webp|gif|pdf)$/i.test(filePath)) res.setHeader("Content-Disposition", "attachment");
      },
    }),
  );

  app.use(seoRoutes);

  if (config.CLIENT_DIST) {
    const dist = path.resolve(config.CLIENT_DIST);
    // Only Vite's content-hashed files may be cached forever; favicon, theme-init.js etc. keep their names.
    const hashedAssets = path.join(dist, "assets") + path.sep;
    app.use(
      express.static(dist, {
        index: false,
        setHeaders: (res, p) =>
          res.setHeader("Cache-Control", p.startsWith(hashedAssets) ? "public, max-age=31536000, immutable" : "no-cache"),
      }),
    );
    app.use(spaHandler);
  }

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
