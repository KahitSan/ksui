import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@solidjs/testing-library";
import Tooltip from "./Tooltip";

describe("Tooltip", () => {
  it("links wrapper aria-describedby to the tooltip role element", () => {
    render(() => (
      <Tooltip content="More information">
        <button type="button">i</button>
      </Tooltip>
    ));
    const tooltip = screen.getByRole("tooltip");
    expect(tooltip.textContent).toBe("More information");
    const wrap = tooltip.closest("[data-tooltip-wrap]");
    expect(wrap?.getAttribute("aria-describedby")).toBe(tooltip.id);
    expect(wrap?.getAttribute("data-tooltip-trigger")).toBe("true");
  });

  it("opens only on hover or :focus-visible, never on non-keyboard focus-within", async () => {
    vi.resetModules();
    const { default: FreshTooltip } = await import("./Tooltip");
    render(() => (
      <FreshTooltip content="Header info">
        <button type="button">i</button>
      </FreshTooltip>
    ));
    const tooltip = screen.getByRole("tooltip");
    expect(tooltip.className).toContain("ksui-tooltip-bubble");
    expect(tooltip.className).not.toContain("group-focus-within/tt:opacity-100");
    const style = document.getElementById("ksui-tooltip-style");
    expect(style?.textContent).toContain(":hover>.ksui-tooltip-bubble");
    expect(style?.textContent).toContain(":has(:focus-visible)>.ksui-tooltip-bubble");
    expect(style?.textContent).not.toContain(":focus-within");
  });
});
