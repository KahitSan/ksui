import { describe, expect, it } from "vitest";
import { buildAccountLogoSrc, buildLogoSrc } from "./account-logo-url";

describe("account-logo-url", () => {
  it("streams private account logos through /api/financial-accounts/:id/logo/raw when hasLogo is true", () => {
    expect(
      buildAccountLogoSrc({
        id: 10,
        hasLogo: true,
        s3_link: "https://cdn.hilinga.com/uploads/financial-accounts/3/gcash.webp",
      }),
    ).toBe("/api/financial-accounts/10/logo/raw");
  });

  it("never returns /logo/raw when hasLogo is explicitly false", () => {
    expect(
      buildAccountLogoSrc({
        id: 11,
        hasLogo: false,
        s3_link: "https://cdn.hilinga.com/uploads/financial-accounts/3/stale.webp",
      }),
    ).toBe("");
  });

  it("falls back to /logo/raw for legacy rows omitting hasLogo when s3_link is present", () => {
    expect(
      buildAccountLogoSrc({
        id: 9,
        s3_link: "https://cdn.hilinga.com/uploads/financial-accounts/3/sb.webp",
      }),
    ).toBe("/api/financial-accounts/9/logo/raw");
  });

  it("returns empty string when id or logo is missing", () => {
    expect(buildAccountLogoSrc({ id: 10, hasLogo: undefined, s3_link: null })).toBe("");
    expect(buildAccountLogoSrc({ id: 0, hasLogo: true })).toBe("");
    expect(buildAccountLogoSrc({ id: "", hasLogo: true })).toBe("");
  });

  it("keeps buildLogoSrc rejecting unsafe schemes", () => {
    expect(buildLogoSrc("javascript:alert(1)")).toBe("");
    expect(buildLogoSrc("data:image/svg+xml,<svg/>")).toBe("");
    expect(buildLogoSrc("https://cdn.example.com/a.png")).toBe("https://cdn.example.com/a.png");
  });
});
