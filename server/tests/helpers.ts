import request from "supertest";
import sharp from "sharp";
import { createApp } from "../src/app.js";
import { prisma } from "../src/db.js";
import { hashPassword } from "../src/lib/security.js";

export const app = createApp();
export { prisma };

export const ADMIN = { email: "admin@test.local", password: "AdminPass123" };
export const EDITOR = { email: "editor@test.local", password: "EditorPass123" };

export async function ensureUsers() {
  for (const [u, role] of [
    [ADMIN, "ADMIN"],
    [EDITOR, "EDITOR"],
  ] as const) {
    await prisma.user.upsert({
      where: { email: u.email },
      create: { email: u.email, name: role, role, passwordHash: await hashPassword(u.password) },
      update: { isActive: true, role, passwordHash: await hashPassword(u.password) },
    });
  }
}

/** Logs in and returns an agent with cookie jar + CSRF token. */
export async function login(who = ADMIN) {
  const agent = request.agent(app);
  const r = await agent.post("/api/auth/login").send(who);
  if (r.status !== 200) throw new Error(`login failed: ${r.status} ${JSON.stringify(r.body)}`);
  return { agent, csrf: r.body.csrfToken as string };
}

export const png = (w = 40, h = 30) =>
  sharp({ create: { width: w, height: h, channels: 3, background: "#0072B0" } })
    .png()
    .toBuffer();
export const pdf = () => Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n");
