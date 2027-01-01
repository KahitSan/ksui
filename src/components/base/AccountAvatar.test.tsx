import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import AccountAvatar from "./AccountAvatar";

describe("AccountAvatar (KS-672)", () => {
  afterEach(() => cleanup());

  it("renders /api/financial-accounts/:id/logo/raw when hasLogo is true and falls back to icon on error", () => {
    render(() => (
      <AccountAvatar
        account={{
          id: 10,
          name: "GCash",
          type: "e_wallet",
          hasLogo: true,
          s3_link: "https://cdn.hilinga.com/uploads/financial-accounts/3/gcash.webp",
        }}
        size={24}
      />
    ));

    const img = screen.getByTestId("account-avatar-10").querySelector("img");
    expect(img).toBeTruthy();
    expect(img!.getAttribute("src")).toBe("/api/financial-accounts/10/logo/raw");

    fireEvent.error(img!);
    expect(screen.getByTestId("account-avatar-10").querySelector("img")).toBeNull();
    expect(screen.getByTestId("account-avatar-10").querySelector("svg")).toBeTruthy();
  });

  it("does not render an img or request /logo/raw when hasLogo is false", () => {
    render(() => (
      <AccountAvatar
        account={{
          id: 11,
          name: "Cash in the office",
          type: "cash",
          hasLogo: false,
          icon: "banknote",
          color: "#059669",
        }}
        size={24}
      />
    ));

    const chip = screen.getByTestId("account-avatar-11");
    expect(chip.querySelector("img")).toBeNull();
    expect(chip.querySelector("svg")).toBeTruthy();
  });

  it("renders user profile photo and falls back to initials SVG on error", () => {
    render(() => (
      <AccountAvatar
        account={{
          id: 0,
          type: "user",
          name: "Luis Edward Miranda",
          image: "https://lh3.googleusercontent.com/a/luis-photo",
        }}
        size={28}
      />
    ));

    const img = screen.getByTestId("account-avatar-0").querySelector("img")!;
    expect(img.getAttribute("src")).toBe("https://lh3.googleusercontent.com/a/luis-photo");

    fireEvent.error(img);
    expect(img.getAttribute("src")).toContain("data:image/svg+xml;utf8,");
    expect(decodeURIComponent(img.getAttribute("src")!)).toContain(">LM<");
  });

  it("renders initials SVG directly when user has no profile photo", () => {
    render(() => (
      <AccountAvatar
        account={{ id: 0, type: "user", name: "Luis Edward Miranda", image: null }}
        size={28}
      />
    ));

    const img = screen.getByTestId("account-avatar-0").querySelector("img")!;
    expect(decodeURIComponent(img.getAttribute("src")!)).toContain(">LM<");
  });
});
