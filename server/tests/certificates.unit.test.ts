import { describe, expect, it } from "vitest";
import { detectProvider, resolveVerificationStatus } from "../src/lib/certificates.js";

describe("certificate provider detection", () => {
  const cases: [string, string | null][] = [
    ["https://www.coursera.org/account/accomplishments/verify/ABC123XYZ", "Coursera"],
    ["https://coursera.org/share/0123456789abcdef", "Coursera"],
    ["https://www.udemy.com/certificate/UC-1234-abcd/", "Udemy"],
    ["https://ude.my/UC-1234", "Udemy"],
    ["https://credentials.google.com/verify/xyz", "Google"],
    ["https://learn.microsoft.com/en-us/users/someone/credentials/abc", "Microsoft Learn"],
    ["https://www.skillsbuild.org/badge/1", "IBM SkillsBuild"],
    ["https://www.linkedin.com/learning/certificates/abc123", "LinkedIn Learning"],
    ["https://www.freecodecamp.org/certification/bidaaye/responsive-web-design", "freeCodeCamp"],
    ["https://www.credly.com/badges/1234-5678", "IBM (Credly)"], // longest rule wins
    ["https://www.netacad.com/certificates?issuanceId=1", "Cisco Networking Academy"],
    ["https://some-university.edu/certificates/42", null], // valid but unknown → manual entry
  ];
  for (const [url, expected] of cases) {
    it(`${url} → ${expected ?? "unknown"}`, () => {
      const r = detectProvider(url);
      expect(r.valid).toBe(true);
      if (r.valid) expect(r.provider).toBe(expected);
    });
  }

  it("does not treat linkedin.com (non-learning) as LinkedIn Learning", () => {
    const r = detectProvider("https://www.linkedin.com/in/someone");
    expect(r.valid && r.provider).toBe(null);
  });

  it("does not match look-alike domains", () => {
    const r = detectProvider("https://coursera.org.evil.com/verify/1");
    expect(r.valid && r.provider).toBe(null);
    const r2 = detectProvider("https://notcoursera.org/verify/1");
    expect(r2.valid && r2.provider).toBe(null);
  });

  it.each([
    "javascript:alert(1)",
    "data:text/html,hi",
    "ftp://coursera.org/x",
    "http://localhost/x",
    "http://127.0.0.1/x",
    "not a url",
    "",
    "https://user:pw@coursera.org/x",
  ])("rejects %s", (u) => expect(detectProvider(u).valid).toBe(false));

  it("adds https:// to bare domains", () => {
    const r = detectProvider("coursera.org/verify/ABC");
    expect(r.valid && r.normalizedUrl).toBe("https://coursera.org/verify/ABC");
  });

  it("uses a custom registry", () => {
    const r = detectProvider("https://academy.example.org/c/1", [{ name: "Example Academy", domains: ["academy.example.org"] }]);
    expect(r.valid && r.provider).toBe("Example Academy");
  });
});

describe("verification status rules", () => {
  const url = "https://coursera.org/verify/X";
  it("a URL alone is never VERIFIED", () => {
    expect(resolveVerificationStatus({ actorIsAdmin: false, credentialUrl: url })).toBe("LINK_AVAILABLE");
    expect(resolveVerificationStatus({ actorIsAdmin: true, credentialUrl: url })).toBe("LINK_AVAILABLE");
  });
  it("no link → NO_LINK", () => expect(resolveVerificationStatus({ actorIsAdmin: true })).toBe("NO_LINK"));
  it("only admins can set VERIFIED", () => {
    expect(resolveVerificationStatus({ requested: "VERIFIED", actorIsAdmin: true, credentialUrl: url })).toBe("VERIFIED");
    expect(resolveVerificationStatus({ requested: "VERIFIED", actorIsAdmin: false, credentialUrl: url })).toBe("LINK_AVAILABLE");
  });
  it("expired overrides verified", () => {
    expect(
      resolveVerificationStatus({ requested: "VERIFIED", actorIsAdmin: true, credentialUrl: url, expiryDate: new Date("2020-01-01") }),
    ).toBe("EXPIRED");
  });
  it("verification is dropped when the credential URL changes", () => {
    const previous = { status: "VERIFIED" as const, credentialUrl: url, verificationUrl: null };
    expect(resolveVerificationStatus({ actorIsAdmin: false, credentialUrl: url, previous })).toBe("VERIFIED");
    expect(resolveVerificationStatus({ actorIsAdmin: false, credentialUrl: "https://coursera.org/verify/OTHER", previous })).toBe(
      "LINK_AVAILABLE",
    );
  });
  it("PENDING can be requested", () =>
    expect(resolveVerificationStatus({ requested: "PENDING", actorIsAdmin: false, credentialUrl: url })).toBe("PENDING"));
});
