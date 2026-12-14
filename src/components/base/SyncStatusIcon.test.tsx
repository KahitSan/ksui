import { describe, expect, it } from "vitest";
import { render, screen } from "@solidjs/testing-library";
import SyncStatusIcon, { syncStateOf } from "./SyncStatusIcon";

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

  it("maps queue states to icon states", () => {
    expect(["pending", "sending", "failed", "conflict"].map((s) => syncStateOf(s as never))).toEqual([
      "waiting",
      "uploading",
      "failed",
      "needs-you",
    ]);
  });
});
