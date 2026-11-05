import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";
import { app, ensureUsers, login, prisma } from "./helpers.js";

beforeAll(ensureUsers);

describe("confidential project links stay private on every public endpoint", () => {
  const secret = { githubUrl: "https://github.com/private/leak-check", liveUrl: "https://internal.example.org/leak-check" };
  const expectNoSecretLinks = (body: unknown) => {
    const text = JSON.stringify(body);
    expect(text).not.toContain(secret.githubUrl);
    expect(text).not.toContain(secret.liveUrl);
  };

  beforeAll(async () => {
    const { agent, csrf } = await login();
    for (const body of [
      { title: "Leak Check Secret", ...secret, isConfidential: true },
      { title: "Leak Check Open", githubUrl: "https://github.com/public/open-repo" },
    ]) {
      const r = await agent
        .post("/api/admin/r/projects")
        .set("X-CSRF-Token", csrf)
        .send({ category: "Automation", summary: "regression fixture", isFeatured: true, isPublished: true, sortOrder: -1000, ...body });
      expect(r.status).toBe(201);
    }
  });

  it("list endpoint", async () => {
    const r = await request(app).get("/api/public/projects?category=Automation");
    expect(r.status).toBe(200);
    expect(r.body.items.some((p: { slug: string }) => p.slug === "leak-check-secret")).toBe(true);
    expectNoSecretLinks(r.body);
  });

  it("home endpoint", async () => {
    const r = await request(app).get("/api/public/home");
    expect(r.status).toBe(200);
    expect(r.body.projects.some((p: { slug: string }) => p.slug === "leak-check-secret")).toBe(true);
    expectNoSecretLinks(r.body);
  });

  it("related projects on a detail page", async () => {
    const r = await request(app).get("/api/public/projects/leak-check-open");
    expect(r.status).toBe(200);
    expect(r.body.related.some((p: { slug: string }) => p.slug === "leak-check-secret")).toBe(true);
    expectNoSecretLinks(r.body);
  });

  it("non-confidential links are still public", async () => {
    const r = await request(app).get("/api/public/projects?category=Automation");
    const open = r.body.items.find((p: { slug: string }) => p.slug === "leak-check-open");
    expect(open.githubUrl).toBe("https://github.com/public/open-repo");
  });
});

describe("home page certificates", () => {
  it("shows a lapsed credential as expired and hides who verified it", async () => {
    const admin = await prisma.user.findFirstOrThrow({ where: { role: "ADMIN" } });
    await prisma.certificate.create({
      data: {
        title: "Lapsed Home Cert",
        issuer: "Regression",
        isFeatured: true,
        isPublished: true,
        sortOrder: -1000,
        verificationStatus: "VERIFIED",
        verifiedById: admin.id,
        expiryDate: new Date(Date.now() - 86400_000),
      },
    });
    const r = await request(app).get("/api/public/home");
    const cert = r.body.certificates.find((c: { title: string }) => c.title === "Lapsed Home Cert");
    expect(cert.verificationStatus).toBe("EXPIRED");
    expect(cert).not.toHaveProperty("verifiedById");
  });
});

describe("spam honeypot", () => {
  it("is dropped silently, without telling the sender why", async () => {
    const before = await prisma.inquiry.count();
    const r = await request(app)
      .post("/api/public/contact")
      .send({ name: "Bot", email: "bot@example.com", message: "Buy cheap things now!!", website: "http://spam" });
    expect(r.status).toBe(202);
    expect(await prisma.inquiry.count()).toBe(before);
  });
});

describe("admin resource API robustness", () => {
  it.each(["constructor", "__proto__", "toString"])("treats %s as an unknown resource", async (name) => {
    const { agent } = await login();
    const r = await agent.get(`/api/admin/r/${name}`);
    expect(r.status).toBe(404);
  });

  it.each(["filter.verificationStatus=BOGUS", "filter.isPublished=maybe"])("rejects bad filter value %s with 400", async (qs) => {
    const { agent } = await login();
    const r = await agent.get(`/api/admin/r/certificates?${qs}`);
    expect(r.status).toBe(400);
  });

  it("certificate detect works with a credential ID and no issuer", async () => {
    const { agent, csrf } = await login();
    const r = await agent
      .post("/api/admin/certificates/detect")
      .set("X-CSRF-Token", csrf)
      .send({ url: "https://www.coursera.org/verify/ABC", credentialId: "ABC" });
    expect(r.status).toBe(200);
    expect(r.body.provider).toBe("Coursera");
  });
});

describe("settings", () => {
  it("accepts the seeded SEO title length", async () => {
    const { agent, csrf } = await login();
    const defaultTitle = "Aweis Ahmed Sabrie (Bidaaye) — AI Engineer | Digital Health | Data & Automation";
    const r = await agent
      .put("/api/admin/settings/seo")
      .set("X-CSRF-Token", csrf)
      .send({ defaultTitle, titleTemplate: "%s | BIDAAYE", description: "Regression check for the seeded SEO title." });
    expect(r.status).toBe(200);
  });
});
