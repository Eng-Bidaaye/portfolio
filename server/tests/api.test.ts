import fs from "node:fs";
import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";
import { ADMIN, app, EDITOR, ensureUsers, login, pdf, png, prisma } from "./helpers.js";

beforeAll(async () => {
  await ensureUsers();
  await prisma.certificateCategory.upsert({
    where: { slug: "ai" },
    create: { name: "AI & Artificial Intelligence", slug: "ai" },
    update: {},
  });
});

describe("health & security headers", () => {
  it("health reports DB up", async () => {
    const r = await request(app).get("/api/health");
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ ok: true, db: "up" });
  });
  it("sets security headers and hides x-powered-by", async () => {
    const r = await request(app).get("/api/health");
    expect(r.headers["x-powered-by"]).toBeUndefined();
    expect(r.headers["content-security-policy"]).toContain("default-src 'self'");
    expect(r.headers["x-content-type-options"]).toBe("nosniff");
    expect(r.headers["x-frame-options"]).toBeDefined();
  });
  it("unknown API route is a JSON 404", async () => {
    const r = await request(app).get("/api/nope");
    expect(r.status).toBe(404);
  });
});

describe("authentication", () => {
  it("rejects wrong password with a generic message", async () => {
    const r = await request(app).post("/api/auth/login").send({ email: ADMIN.email, password: "wrong-Password1" });
    expect(r.status).toBe(401);
    expect(r.body.error).toBe("Invalid email or password");
    const r2 = await request(app).post("/api/auth/login").send({ email: "nobody@test.local", password: "wrong-Password1" });
    expect(r2.body.error).toBe("Invalid email or password");
  });

  it("sets an httpOnly SameSite=Strict session cookie and stores only a hash", async () => {
    const r = await request(app).post("/api/auth/login").send(ADMIN);
    expect(r.status).toBe(200);
    const cookie = String(r.headers["set-cookie"]);
    expect(cookie).toMatch(/bid_session=/);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Strict/i);
    const raw = cookie.match(/bid_session=([^;]+)/)![1];
    expect(await prisma.session.findFirst({ where: { tokenHash: raw } })).toBeNull();
    expect(r.body.user).not.toHaveProperty("passwordHash");
  });

  it("admin API requires a session", async () => {
    expect((await request(app).get("/api/admin/overview")).status).toBe(401);
    expect((await request(app).post("/api/admin/r/projects").send({})).status).toBe(401);
  });

  it("state-changing requests require the CSRF token", async () => {
    const { agent, csrf } = await login();
    const body = { title: "CSRF probe", category: "Automation", summary: "x" };
    expect((await agent.post("/api/admin/r/projects").send(body)).status).toBe(403);
    expect((await agent.post("/api/admin/r/projects").set("X-CSRF-Token", "bad").send(body)).status).toBe(403);
    const ok = await agent.post("/api/admin/r/projects").set("X-CSRF-Token", csrf).send(body);
    expect(ok.status).toBe(201);
  });

  it("me + logout invalidates the session", async () => {
    const { agent, csrf } = await login();
    expect((await agent.get("/api/auth/me")).body.user.email).toBe(ADMIN.email);
    expect((await agent.post("/api/auth/logout").set("X-CSRF-Token", csrf)).status).toBe(200);
    expect((await agent.get("/api/auth/me")).body.user).toBeNull();
    expect((await agent.get("/api/admin/overview")).status).toBe(401);
  });

  it("there is no public registration endpoint", async () => {
    expect((await request(app).post("/api/auth/register").send({ email: "x@y.z", password: "Abcdefgh123" })).status).toBe(404);
  });

  it("password reset: same answer for unknown emails, token works once", async () => {
    const r1 = await request(app).post("/api/auth/forgot-password").send({ email: "unknown@test.local" });
    expect(r1.status).toBe(200);
    // create a token directly (email delivery is out of scope for the test)
    const { hashToken } = await import("../src/lib/security.js");
    const user = await prisma.user.findUniqueOrThrow({ where: { email: EDITOR.email } });
    await prisma.passwordResetToken.create({
      data: { tokenHash: hashToken("reset-token-for-tests-1234567890"), userId: user.id, expiresAt: new Date(Date.now() + 60_000) },
    });
    const weak = await request(app)
      .post("/api/auth/reset-password")
      .send({ token: "reset-token-for-tests-1234567890", newPassword: "short" });
    expect(weak.status).toBe(400);
    const ok = await request(app)
      .post("/api/auth/reset-password")
      .send({ token: "reset-token-for-tests-1234567890", newPassword: "EditorPass123" });
    expect(ok.status).toBe(200);
    const again = await request(app)
      .post("/api/auth/reset-password")
      .send({ token: "reset-token-for-tests-1234567890", newPassword: "EditorPass123" });
    expect(again.status).toBe(400);
  });
});

describe("role-based access", () => {
  it("editors cannot manage users or providers", async () => {
    const { agent, csrf } = await login(EDITOR);
    expect((await agent.get("/api/admin/users")).status).toBe(403);
    expect(
      (
        await agent
          .post("/api/admin/users")
          .set("X-CSRF-Token", csrf)
          .send({ name: "x", email: "x@x.io", role: "ADMIN", password: "Abcdefgh123" })
      ).status,
    ).toBe(403);
    expect(
      (
        await agent
          .post("/api/admin/r/certificateProviders")
          .set("X-CSRF-Token", csrf)
          .send({ name: "X", domains: ["x.com"] })
      ).status,
    ).toBe(403);
  });
  it("admin cannot demote themselves (keeps at least one admin)", async () => {
    const { agent, csrf } = await login();
    const me = (await agent.get("/api/auth/me")).body.user;
    const r = await agent.put(`/api/admin/users/${me.id}`).set("X-CSRF-Token", csrf).send({ name: "A", role: "EDITOR", isActive: true });
    expect(r.status).toBe(403);
  });
  it("admin can create a user with a strong password only", async () => {
    const { agent, csrf } = await login();
    const weak = await agent
      .post("/api/admin/users")
      .set("X-CSRF-Token", csrf)
      .send({ name: "N", email: "n@test.local", role: "EDITOR", password: "weak" });
    expect(weak.status).toBe(400);
    const ok = await agent
      .post("/api/admin/users")
      .set("X-CSRF-Token", csrf)
      .send({ name: "N", email: "n@test.local", role: "EDITOR", password: "StrongPass123" });
    expect(ok.status).toBe(201);
    expect(ok.body).not.toHaveProperty("passwordHash");
  });
});

describe("content management → public site sync", () => {
  it("draft projects stay private; publishing makes them public; filters & search work", async () => {
    const { agent, csrf } = await login(EDITOR);
    const c = await agent
      .post("/api/admin/r/projects")
      .set("X-CSRF-Token", csrf)
      .send({
        title: "Clinic Dashboard",
        category: "Data Analytics",
        summary: "Power BI dashboard for clinics",
        technologies: ["Power BI", "SQL"],
        isPublished: false,
        githubUrl: "https://github.com/Eng-Bidaaye/x",
      });
    expect(c.status).toBe(201);
    expect(c.body.slug).toBe("clinic-dashboard");
    expect((await request(app).get("/api/public/projects/clinic-dashboard")).status).toBe(404);

    const u = await agent
      .put(`/api/admin/r/projects/${c.body.id}`)
      .set("X-CSRF-Token", csrf)
      .send({ ...c.body, isPublished: true, isFeatured: true });
    expect(u.status).toBe(200);
    const pub = await request(app).get("/api/public/projects/clinic-dashboard");
    expect(pub.status).toBe(200);
    expect(pub.body.project.githubUrl).toBe("https://github.com/Eng-Bidaaye/x");

    const list = await request(app).get("/api/public/projects?category=Data%20Analytics&search=clinic");
    expect(list.body.items.map((p: { slug: string }) => p.slug)).toContain("clinic-dashboard");
    const none = await request(app).get("/api/public/projects?category=Networking&search=clinic");
    expect(none.body.items).toHaveLength(0);

    const home = await request(app).get("/api/public/home");
    expect(home.body.projects.map((p: { slug: string }) => p.slug)).toContain("clinic-dashboard");
  });

  it("refuses to publish content that still has EDIT ME placeholders", async () => {
    const { agent, csrf } = await login();
    const draft = await agent
      .post("/api/admin/r/education")
      .set("X-CSRF-Token", csrf)
      .send({ qualification: "BSc", institution: "EDIT ME — institution name", isPublished: false });
    expect(draft.status).toBe(201);
    const pub = await agent
      .put(`/api/admin/r/education/${draft.body.id}`)
      .set("X-CSRF-Token", csrf)
      .send({ ...draft.body, isPublished: true });
    expect(pub.status).toBe(400);
    expect(pub.body.details.fieldErrors).toHaveProperty("institution");
    const fixed = await agent
      .put(`/api/admin/r/education/${draft.body.id}`)
      .set("X-CSRF-Token", csrf)
      .send({ ...draft.body, institution: "Real University", isPublished: true });
    expect(fixed.status).toBe(200);
  });

  it("duplicate titles get unique slugs", async () => {
    const { agent, csrf } = await login();
    const a = await agent
      .post("/api/admin/r/projects")
      .set("X-CSRF-Token", csrf)
      .send({ title: "Same Name", category: "Automation", summary: "a" });
    const b = await agent
      .post("/api/admin/r/projects")
      .set("X-CSRF-Token", csrf)
      .send({ title: "Same Name", category: "Automation", summary: "b" });
    expect(a.body.slug).toBe("same-name");
    expect(b.body.slug).toBe("same-name-2");
  });

  it("confidential projects never expose repo/live links publicly", async () => {
    const { agent, csrf } = await login();
    await agent.post("/api/admin/r/projects").set("X-CSRF-Token", csrf).send({
      title: "Gov System",
      category: "Digital Health",
      summary: "internal",
      githubUrl: "https://github.com/private/repo",
      liveUrl: "https://internal.example.org",
      isConfidential: true,
      isPublished: true,
    });
    const r = await request(app).get("/api/public/projects/gov-system");
    expect(r.body.project.githubUrl).toBeNull();
    expect(r.body.project.liveUrl).toBeNull();
  });

  it("rejects unsafe URLs in content", async () => {
    const { agent, csrf } = await login();
    const r = await agent
      .post("/api/admin/r/projects")
      .set("X-CSRF-Token", csrf)
      .send({ title: "XSS", category: "Automation", summary: "x", liveUrl: "javascript:alert(1)" });
    expect(r.status).toBe(400);
  });

  it("validation errors are 400 with details", async () => {
    const { agent, csrf } = await login();
    const r = await agent.post("/api/admin/r/projects").set("X-CSRF-Token", csrf).send({ title: "", category: "Not a category" });
    expect(r.status).toBe(400);
    expect(r.body.details.fieldErrors).toHaveProperty("title");
    expect(r.body.details.fieldErrors).toHaveProperty("category");
  });

  it("search input is parameterised (SQL injection attempt is harmless)", async () => {
    const r = await request(app).get(`/api/public/projects?search=${encodeURIComponent('\' OR 1=1; DROP TABLE "Project"; --')}`);
    expect(r.status).toBe(200);
    expect(r.body.items).toHaveLength(0);
    expect(await prisma.project.count()).toBeGreaterThan(0);
  });

  it("settings are validated and drive the public site", async () => {
    const { agent, csrf } = await login();
    const bad = await agent.put("/api/admin/settings/homepage").set("X-CSRF-Token", csrf).send({ greeting: "Hi" });
    expect(bad.status).toBe(400);
    const profile = {
      fullName: "Aweis Ahmed Sabrie",
      brandName: "BIDAAYE",
      headline: "AI Engineer | Digital Health & Health Information Systems | Data & Automation",
      emails: [{ label: "Brand", email: "bidaaye.damk@gmail.com" }],
    };
    expect((await agent.put("/api/admin/settings/profile").set("X-CSRF-Token", csrf).send(profile)).status).toBe(200);
    const site = await request(app).get("/api/public/site");
    expect(site.body.profile.headline).toBe(profile.headline);
    expect((await agent.put("/api/admin/settings/unknown").set("X-CSRF-Token", csrf).send({})).status).toBe(404);
  });

  it("reorder updates sortOrder", async () => {
    const { agent, csrf } = await login();
    const a = await agent.post("/api/admin/r/services").set("X-CSRF-Token", csrf).send({ title: "Svc A", description: "a" });
    const b = await agent.post("/api/admin/r/services").set("X-CSRF-Token", csrf).send({ title: "Svc B", description: "b" });
    expect(
      (
        await agent
          .post("/api/admin/r/services/reorder")
          .set("X-CSRF-Token", csrf)
          .send({ ids: [b.body.id, a.body.id] })
      ).status,
    ).toBe(200);
    const list = (await request(app).get("/api/public/services")).body.map((s: { title: string }) => s.title);
    expect(list.indexOf("Svc B")).toBeLessThan(list.indexOf("Svc A"));
  });

  it("delete removes content and writes an audit log", async () => {
    const { agent, csrf } = await login();
    const t = await agent
      .post("/api/admin/r/testimonials")
      .set("X-CSRF-Token", csrf)
      .send({ name: "T", quote: "Great", isPublished: true });
    expect((await request(app).get("/api/public/testimonials")).body).toHaveLength(1);
    expect((await agent.delete(`/api/admin/r/testimonials/${t.body.id}`).set("X-CSRF-Token", csrf)).status).toBe(204);
    expect((await request(app).get("/api/public/testimonials")).body).toHaveLength(0);
    expect(await prisma.auditLog.count({ where: { action: "delete", entity: "Testimonial", entityId: t.body.id } })).toBe(1);
  });
});

describe("blog publishing", () => {
  it("drafts are hidden, scheduled posts appear only after their date", async () => {
    const { agent, csrf } = await login();
    const draft = await agent
      .post("/api/admin/r/posts")
      .set("X-CSRF-Token", csrf)
      .send({ title: "Draft Post", content: "Hello world ".repeat(500), category: "Technology", status: "draft" });
    expect(draft.status).toBe(201);
    expect(draft.body.readingMinutes).toBe(5);
    expect(draft.body.excerpt).toMatch(/^Hello world/);
    expect((await request(app).get("/api/public/posts/draft-post")).status).toBe(404);

    const past = await agent
      .post("/api/admin/r/posts")
      .set("X-CSRF-Token", csrf)
      .send({ title: "Scheduled Future", content: "x", category: "Technology", status: "scheduled", publishedAt: "2020-01-01" });
    expect(past.status).toBe(400); // must be a future date

    const fut = await agent
      .post("/api/admin/r/posts")
      .set("X-CSRF-Token", csrf)
      .send({
        title: "Scheduled Future",
        content: "x",
        category: "Technology",
        status: "scheduled",
        publishedAt: new Date(Date.now() + 86400_000).toISOString(),
      });
    expect(fut.status).toBe(201);
    expect((await request(app).get("/api/public/posts/scheduled-future")).status).toBe(404);
    // simulate time passing
    await prisma.blogPost.update({ where: { id: fut.body.id }, data: { publishedAt: new Date(Date.now() - 1000) } });
    expect((await request(app).get("/api/public/posts/scheduled-future")).status).toBe(200);

    const pub = await agent
      .post("/api/admin/r/posts")
      .set("X-CSRF-Token", csrf)
      .send({ title: "Live Post", content: "AI in health", category: "AI Engineering", tags: ["AI"], status: "published" });
    expect(pub.body.publishedAt).toBeTruthy();
    const list = await request(app).get("/api/public/posts?category=AI%20Engineering");
    expect(list.body.items.map((p: { slug: string }) => p.slug)).toEqual(["live-post"]);
    expect(list.body.items[0]).not.toHaveProperty("content");
    const byTag = await request(app).get("/api/public/posts?tag=AI");
    expect(byTag.body.total).toBe(1);
  });
});

describe("certificates", () => {
  it("detect endpoint recognises providers and flags duplicates", async () => {
    const { agent, csrf } = await login();
    const d = await agent
      .post("/api/admin/certificates/detect")
      .set("X-CSRF-Token", csrf)
      .send({ url: "https://www.coursera.org/account/accomplishments/verify/AAA111" });
    expect(d.body).toMatchObject({ valid: true, provider: "Coursera", domain: "coursera.org", duplicate: null });
    const bad = await agent.post("/api/admin/certificates/detect").set("X-CSRF-Token", csrf).send({ url: "javascript:alert(1)" });
    expect(bad.body.valid).toBe(false);
  });

  it("Coursera + Udemy + custom provider certificates; status is never auto-verified", async () => {
    const { agent, csrf } = await login(EDITOR);
    const cat = await prisma.certificateCategory.findUniqueOrThrow({ where: { slug: "ai" } });
    const coursera = await agent.post("/api/admin/r/certificates").set("X-CSRF-Token", csrf).send({
      title: "AI For Everyone",
      issuer: "DeepLearning.AI",
      credentialUrl: "https://www.coursera.org/account/accomplishments/verify/AAA111",
      categoryId: cat.id,
      isPublished: true,
      verificationStatus: "VERIFIED",
    });
    expect(coursera.status).toBe(201);
    expect(coursera.body.provider).toBe("Coursera");
    expect(coursera.body.providerDomain).toBe("coursera.org");
    expect(coursera.body.verificationStatus).toBe("LINK_AVAILABLE"); // editor asked for VERIFIED → refused

    const udemy = await agent.post("/api/admin/r/certificates").set("X-CSRF-Token", csrf).send({
      title: "Python Programming for Beginners",
      issuer: "Udemy",
      credentialUrl: "https://www.udemy.com/certificate/UC-abc-123/",
      isPublished: true,
    });
    expect(udemy.body.provider).toBe("Udemy");

    const custom = await agent.post("/api/admin/r/certificates").set("X-CSRF-Token", csrf).send({
      title: "Health Informatics Workshop",
      issuer: "Local Training Centre",
      provider: "Local Training Centre",
      isPublished: true,
    });
    expect(custom.body.provider).toBe("Local Training Centre");
    expect(custom.body.verificationStatus).toBe("NO_LINK");

    const manualWins = await agent.post("/api/admin/r/certificates").set("X-CSRF-Token", csrf).send({
      title: "Specialisation",
      issuer: "Johns Hopkins",
      provider: "Johns Hopkins via Coursera",
      credentialUrl: "https://coursera.org/verify/specialization/ZZZ",
      isPublished: false,
    });
    expect(manualWins.body.provider).toBe("Johns Hopkins via Coursera");

    // duplicate URL is rejected
    const dup = await agent.post("/api/admin/r/certificates").set("X-CSRF-Token", csrf).send({
      title: "AI For Everyone again",
      issuer: "DeepLearning.AI",
      credentialUrl: "https://www.coursera.org/account/accomplishments/verify/AAA111",
    });
    expect(dup.status).toBe(409);
    expect(dup.body.details.duplicateId).toBe(coursera.body.id);

    // invalid URL
    const bad = await agent
      .post("/api/admin/r/certificates")
      .set("X-CSRF-Token", csrf)
      .send({ title: "Bad", issuer: "X", credentialUrl: "http://localhost/c" });
    expect(bad.status).toBe(400);

    // editor cannot verify
    expect(
      (await agent.post(`/api/admin/certificates/${coursera.body.id}/verify`).set("X-CSRF-Token", csrf).send({ verified: true })).status,
    ).toBe(403);
  });

  it("admin verification, expiry, public filtering & search", async () => {
    const { agent, csrf } = await login(ADMIN);
    const c = await prisma.certificate.findFirstOrThrow({ where: { title: "AI For Everyone" } });
    const v = await agent.post(`/api/admin/certificates/${c.id}/verify`).set("X-CSRF-Token", csrf).send({ verified: true });
    expect(v.body.verificationStatus).toBe("VERIFIED");
    expect(v.body.verifiedAt).toBeTruthy();

    // editing other fields keeps verification while links are unchanged
    const { agent: ed, csrf: edCsrf } = await login(EDITOR);
    const kept = await ed
      .put(`/api/admin/r/certificates/${c.id}`)
      .set("X-CSRF-Token", edCsrf)
      .send({ ...v.body, description: "updated" });
    expect(kept.body.verificationStatus).toBe("VERIFIED");
    // changing the URL drops it
    const changed = await ed
      .put(`/api/admin/r/certificates/${c.id}`)
      .set("X-CSRF-Token", edCsrf)
      .send({ ...kept.body, credentialUrl: "https://www.coursera.org/account/accomplishments/verify/CHANGED" });
    expect(changed.body.verificationStatus).toBe("LINK_AVAILABLE");

    const expired = await agent.post("/api/admin/r/certificates").set("X-CSRF-Token", csrf).send({
      title: "Old Cert",
      issuer: "Cisco",
      credentialUrl: "https://www.netacad.com/c/1",
      issueDate: "2019-01-01",
      expiryDate: "2021-01-01",
      isPublished: true,
      verificationStatus: "VERIFIED",
    });
    expect(expired.body.verificationStatus).toBe("EXPIRED");
    expect(
      (await agent.post(`/api/admin/certificates/${expired.body.id}/verify`).set("X-CSRF-Token", csrf).send({ verified: true })).status,
    ).toBe(400);

    const pub = await request(app).get("/api/public/certificates?category=ai");
    expect(pub.body.items.map((x: { title: string }) => x.title)).toEqual(["AI For Everyone"]);
    expect(pub.body.items[0]).not.toHaveProperty("verifiedById");
    const search = await request(app).get("/api/public/certificates?search=udemy");
    expect(search.body.items.map((x: { title: string }) => x.title)).toContain("Python Programming for Beginners");
    // unpublished not shown
    const all = await request(app).get("/api/public/certificates");
    expect(all.body.items.map((x: { title: string }) => x.title)).not.toContain("Specialisation");
  });
});

describe("uploads & media", () => {
  it("accepts real images (re-encoded) and PDFs; rejects SVG and disguised files", async () => {
    const { agent, csrf } = await login();
    const ok = await agent
      .post("/api/admin/media")
      .set("X-CSRF-Token", csrf)
      .field("folder", "certificates")
      .attach("files", await png(), "cert.png")
      .attach("files", pdf(), "cert.pdf");
    expect(ok.status).toBe(201);
    expect(ok.body).toHaveLength(2);
    expect(ok.body[0].url).toMatch(/^\/uploads\/certificates\/[\w-]+\.png$/);
    expect(ok.body[0].width).toBe(40);
    const served = await request(app).get(ok.body[0].url);
    expect(served.status).toBe(200);
    expect(served.headers["x-content-type-options"]).toBe("nosniff");

    const svg = await agent
      .post("/api/admin/media")
      .set("X-CSRF-Token", csrf)
      .attach("files", Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'), "x.svg");
    expect(svg.status).toBe(400);
    const fake = await agent
      .post("/api/admin/media")
      .set("X-CSRF-Token", csrf)
      .attach("files", Buffer.from("<html><script>alert(1)</script></html>"), { filename: "evil.png", contentType: "image/png" });
    expect(fake.status).toBe(400);
  });

  it("protects media that is in use, and replace updates references", async () => {
    const { agent, csrf } = await login();
    const up = await agent
      .post("/api/admin/media")
      .set("X-CSRF-Token", csrf)
      .field("folder", "projects")
      .attach("files", await png(), "cover.png");
    const media = up.body[0];
    const proj = await agent
      .post("/api/admin/r/projects")
      .set("X-CSRF-Token", csrf)
      .send({ title: "With Cover", category: "Automation", summary: "x", coverImage: media.url, gallery: [media.url] });
    expect(proj.status).toBe(201);
    const del = await agent.delete(`/api/admin/media/${media.id}`).set("X-CSRF-Token", csrf);
    expect(del.status).toBe(409);
    const rep = await agent
      .post(`/api/admin/media/${media.id}/replace`)
      .set("X-CSRF-Token", csrf)
      .attach("file", await png(80, 60), "cover2.png");
    expect(rep.status).toBe(200);
    const p = await prisma.project.findUniqueOrThrow({ where: { id: proj.body.id } });
    expect(p.coverImage).toBe(rep.body.url);
    expect(p.gallery).toEqual([rep.body.url]);
    expect((await request(app).get(media.url)).status).toBe(404); // old file removed
  });

  it("path traversal in uploads is refused", async () => {
    const r = await request(app).get("/uploads/../.env");
    expect([403, 404]).toContain(r.status);
    const r2 = await request(app).get("/uploads/%2e%2e/private/x");
    expect([400, 403, 404]).toContain(r2.status);
  });
});

describe("CV management", () => {
  it("serves the latest current CV and counts downloads", async () => {
    expect((await request(app).get("/api/public/cv")).status).toBe(404);
    const { agent, csrf } = await login();
    const up1 = await agent
      .post("/api/admin/media")
      .set("X-CSRF-Token", csrf)
      .field("folder", "documents")
      .attach("files", pdf(), "cv-v1.pdf");
    const d1 = await agent
      .post("/api/admin/r/documents")
      .set("X-CSRF-Token", csrf)
      .send({ kind: "cv", title: "CV 2026", fileUrl: up1.body[0].url, version: "v1", isCurrent: true });
    expect(d1.status).toBe(201);
    const up2 = await agent
      .post("/api/admin/media")
      .set("X-CSRF-Token", csrf)
      .field("folder", "documents")
      .attach("files", Buffer.concat([pdf(), Buffer.from("v2")]), "cv-v2.pdf");
    await agent
      .post("/api/admin/r/documents")
      .set("X-CSRF-Token", csrf)
      .send({ kind: "cv", title: "CV 2026 updated", fileUrl: up2.body[0].url, version: "v2", isCurrent: true });

    expect(await prisma.document.count({ where: { kind: "cv", isCurrent: true } })).toBe(1);
    const dl = await request(app).get("/api/public/cv").set("User-Agent", "Mozilla/5.0 test");
    expect(dl.status).toBe(200);
    expect(dl.headers["content-disposition"]).toMatch(/Aweis-Ahmed-Sabrie-CV-v2\.pdf/);
    expect(dl.body.toString()).toContain("v2");
    expect(await prisma.analyticsEvent.count({ where: { type: "cv_download" } })).toBe(1);
    const site = await request(app).get("/api/public/site");
    expect(site.body.cv.version).toBe("v2");
  });
});

describe("contact & hire inquiries", () => {
  it("stores valid contact messages and validates input", async () => {
    const ok = await request(app)
      .post("/api/public/contact")
      .send({
        name: "Recruiter",
        email: "rec@example.com",
        message: "We would like to talk about a role.",
        startedAt: Date.now() - 10_000,
      });
    expect(ok.status).toBe(201);
    expect(await prisma.inquiry.count({ where: { email: "rec@example.com", type: "contact" } })).toBe(1);
    const bad = await request(app).post("/api/public/contact").send({ name: "", email: "nope", message: "hi" });
    expect(bad.status).toBe(400);
  });

  it("drops spam silently (honeypot & instant submit)", async () => {
    const before = await prisma.inquiry.count();
    const hp = await request(app)
      .post("/api/public/contact")
      .send({ name: "Bot", email: "bot@example.com", message: "Buy cheap things now!!", website: "http://spam" });
    expect(hp.status).toBe(202); // honeypot is accepted and discarded, so bots learn nothing
    const fast = await request(app)
      .post("/api/public/contact")
      .send({ name: "Bot", email: "bot@example.com", message: "Buy cheap things now!!", startedAt: Date.now() });
    expect(fast.status).toBe(202);
    expect(await prisma.inquiry.count()).toBe(before);
  });

  it("hire form stores attachment privately; only admins can download it", async () => {
    const r = await request(app)
      .post("/api/public/hire")
      .field("name", "Health NGO")
      .field("email", "ngo@example.org")
      .field("category", "Digital health collaboration")
      .field("projectTitle", "EHR rollout")
      .field("message", "We need support with an EHR rollout in 3 clinics.")
      .field("startedAt", String(Date.now() - 20_000))
      .attach("attachment", pdf(), "brief.pdf");
    expect(r.status).toBe(201);
    const inq = await prisma.inquiry.findUniqueOrThrow({ where: { id: r.body.id } });
    expect(inq.attachment).toMatch(/^private:inquiries\//);
    const privPath = inq.attachment!.replace("private:", "/uploads/");
    expect((await request(app).get(privPath)).status).toBe(404); // not web-served
    expect((await request(app).get(`/api/admin/inquiries/${inq.id}/attachment`)).status).toBe(401);
    const { agent, csrf } = await login(EDITOR);
    const dl = await agent.get(`/api/admin/inquiries/${inq.id}/attachment`);
    expect(dl.status).toBe(200);
    expect(dl.headers["content-disposition"]).toMatch(/attachment/);

    const upd = await agent.put(`/api/admin/r/inquiries/${inq.id}`).set("X-CSRF-Token", csrf).send({ status: "replied" });
    expect(upd.body.status).toBe("replied");
    expect((await agent.post("/api/admin/r/inquiries").set("X-CSRF-Token", csrf).send({})).status).toBe(400);
    const list = await agent.get("/api/admin/r/inquiries?filter.type=hire&search=EHR");
    expect(list.body.total).toBe(1);
  });

  it("rejects an invalid inquiry category", async () => {
    const r = await request(app)
      .post("/api/public/hire")
      .send({ name: "X", email: "x@example.com", category: "Hacking", message: "long enough message" });
    expect(r.status).toBe(400);
  });
});

describe("public endpoints while signed in", () => {
  it("contact form and tracking work for a signed-in admin without a CSRF header", async () => {
    const { agent } = await login();
    const t = await agent.post("/api/public/track").set("User-Agent", "Mozilla/5.0 admin-browser").send({ path: "/blog" });
    expect(t.status).toBe(204);
    const c = await agent
      .post("/api/public/contact")
      .send({ name: "Admin Test", email: "a@example.com", message: "Testing while signed in.", startedAt: Date.now() - 5000 });
    expect(c.status).toBe(201);
    // ...but admin writes still require CSRF
    expect((await agent.post("/api/admin/r/services").send({ title: "x", description: "y" })).status).toBe(403);
    await prisma.analyticsEvent.deleteMany({ where: { path: "/blog" } });
  });
});

describe("analytics", () => {
  it("records pageviews without storing IPs, ignores bots and the admin area", async () => {
    const ua = "Mozilla/5.0 (X11; Linux x86_64) Chrome/130";
    await request(app)
      .post("/api/public/track")
      .set("User-Agent", ua)
      .send({ path: "/projects", referrer: "https://www.linkedin.com/feed" });
    await request(app).post("/api/public/track").set("User-Agent", ua).send({ path: "/" });
    await request(app).post("/api/public/track").set("User-Agent", "Googlebot/2.1").send({ path: "/" });
    await request(app).post("/api/public/track").set("User-Agent", ua).send({ path: "/admin" });
    const bad = await request(app).post("/api/public/track").set("User-Agent", ua).send({ path: "https://evil.com" });
    expect(bad.status).toBe(400);
    const forged = await request(app).post("/api/public/track").set("User-Agent", ua).send({ type: "cv_download", path: "/cv" });
    expect(forged.status).toBe(400);

    const rows = await prisma.analyticsEvent.findMany({ where: { type: "pageview" } });
    expect(rows).toHaveLength(2);
    expect(rows.find((r) => r.path === "/projects")!.refDomain).toBe("linkedin.com");
    expect(new Set(rows.map((r) => r.visitorHash)).size).toBe(1);
    const cols = Object.keys(rows[0]);
    expect(cols).not.toContain("ip");

    const { agent } = await login();
    const a = await agent.get("/api/admin/analytics");
    expect(a.status).toBe(200);
    expect(a.body.summary.pageviews).toBe(2);
    expect(a.body.summary.visitors).toBe(1);
    expect(a.body.summary.cvDownloads).toBe(1);
    expect(a.body.trafficSources.find((s: { source: string }) => s.source === "linkedin.com").views).toBe(1);
    expect(a.body.inquiryCategories.length).toBeGreaterThan(0);
    const ov = await agent.get("/api/admin/overview");
    expect(ov.body.counts.inquiries).toBeGreaterThan(0);
    expect(ov.body.recentActivity.length).toBeGreaterThan(0);
  });
});

describe("SEO", () => {
  it("robots.txt and sitemap.xml list published content only", async () => {
    const robots = await request(app).get("/robots.txt");
    expect(robots.text).toContain("Disallow: /admin");
    expect(robots.text).toContain("Sitemap:");
    const sm = await request(app).get("/sitemap.xml");
    expect(sm.headers["content-type"]).toMatch(/xml/);
    expect(sm.text).toContain("/projects/clinic-dashboard");
    expect(sm.text).toContain("/blog/live-post");
    expect(sm.text).not.toContain("/blog/draft-post");
  });
});

afterAllCleanup();
function afterAllCleanup() {
  // keep test uploads out of the repo
  process.on("exit", () => fs.rmSync(".test-uploads", { recursive: true, force: true }));
}
