import "dotenv/config";
import path from "node:path";
import { z } from "zod";

const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  APP_URL: z.string().url().default("http://localhost:5173"),
  // Comma-separated list of extra allowed CORS origins (dev only; prod is same-origin).
  CORS_ORIGINS: z.string().optional(),
  SESSION_SECRET: z.string().min(32, "SESSION_SECRET must be at least 32 characters"),
  SESSION_TTL_HOURS: z.coerce.number().int().positive().default(12),
  ANALYTICS_SALT: z.string().min(8).default("change-this-salt"),
  UPLOAD_DIR: z.string().default("./uploads"),
  MAX_UPLOAD_MB: z.coerce.number().positive().default(10),
  CLIENT_DIST: z.string().optional(), // path to built client; when set, Express serves the SPA
  TRUST_PROXY: z.string().default("1"),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().optional(),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_FROM: z.string().optional(),
  NOTIFY_EMAIL: z.string().email().optional(),
});

// Treat empty values (e.g. "NOTIFY_EMAIL=" in .env) as "not set".
const rawEnv = Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== undefined && v.trim() !== ""));
const parsed = EnvSchema.safeParse(rawEnv);
if (!parsed.success) {
  console.error("Invalid environment configuration:", parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const env = parsed.data;

if (env.NODE_ENV === "production") {
  for (const [name, value] of [
    ["SESSION_SECRET", env.SESSION_SECRET],
    ["ANALYTICS_SALT", env.ANALYTICS_SALT],
  ]) {
    if (/change|dev-only/i.test(value)) {
      console.error(`Refusing to start: ${name} still uses a placeholder or development value.`);
      process.exit(1);
    }
  }
}

export const config = {
  ...env,
  isProd: env.NODE_ENV === "production",
  isTest: env.NODE_ENV === "test",
  uploadDir: path.resolve(env.UPLOAD_DIR),
  publicUploadDir: path.resolve(env.UPLOAD_DIR, "public"),
  privateUploadDir: path.resolve(env.UPLOAD_DIR, "private"),
  maxUploadBytes: Math.round(env.MAX_UPLOAD_MB * 1024 * 1024),
  sessionCookie: "bid_session",
  corsOrigins: [
    env.APP_URL,
    ...(env.CORS_ORIGINS?.split(",")
      .map((s) => s.trim())
      .filter(Boolean) ?? []),
  ],
};
