import { describe, expect, it } from "vitest";
import { render, screen } from "@solidjs/testing-library";
import SyncStatusIcon, { STYLE_CSS, syncStateOf } from "./SyncStatusIcon";

describe("SyncStatusIcon", () => {
  it("names its state for screen readers and shows the same words on hover", () => {
    render(() => <SyncStatusIcon state="needs-you" />);
    const icon = screen.getByTestId("sync-status-icon");
    expect(icon.getAttribute("role")).toBe("img");
    expect(icon.getAttribute("tabindex")).toBe("0");
    expect(icon.getAttribute("aria-label")).toMatch(/^Needs you/);
    expect(screen.getByRole("tooltip").textContent).toBe(icon.getAttribute("aria-label"));
  });

  it("has no border or background", () => {
    render(() => <SyncStatusIcon state="waiting" />);
    expect(screen.getByTestId("sync-status-icon").className).not.toMatch(/\b(border|bg)-/);
  });

  it("animates a semi-transparent amber upload glyph while waiting or uploading", () => {
    render(() => (
      <>
        <SyncStatusIcon state="waiting" />
        <SyncStatusIcon state="uploading" />
      </>
    ));
    for (const icon of screen.getAllByTestId("sync-status-icon")) {
      expect(icon.className).toContain("color-mix(in_srgb,var(--ks-warning-fg,#fbbf24)_70%,transparent)");
      const frames = icon.querySelectorAll(".ksui-sync-frame");
      expect(frames.length).toBe(16);
      expect(frames[0].getAttribute("data-frame")).toBe("0");
    }
    const css = STYLE_CSS;
    // Motion only for users who allow it; otherwise frame 0 stays as a still icon.
    expect(css).toMatch(/@media \(prefers-reduced-motion:no-preference\)\{\s*\.ksui-sync-frame\{animation:/);
    expect(css).toContain('.ksui-sync-frame[data-frame="0"]{opacity:1}');
  });

  it("keeps the failed and needs-you icons red and still", () => {
    render(() => (
      <>
        <SyncStatusIcon state="failed" />
        <SyncStatusIcon state="needs-you" />
      </>
    ));
    for (const icon of screen.getAllByTestId("sync-status-icon")) {
      expect(icon.className).toContain("var(--ks-danger-fg,#f87171)");
      expect(icon.querySelector(".ksui-sync-frame")).toBeNull();
    }
  });

  it("maps queue states to icon states", () => {
    expect(["pending", "sending", "failed", "conflict"].map((s) => syncStateOf(s as never))).toEqual([
      "waiting",
      "uploading",
      "failed",
      "needs-you",
    ]);
  });
});
