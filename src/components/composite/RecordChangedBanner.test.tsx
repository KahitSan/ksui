import { fireEvent, render, screen } from "@solidjs/testing-library";
import { describe, expect, it, vi } from "vitest";
import RecordChangedBanner from "./RecordChangedBanner";

describe("RecordChangedBanner", () => {
  it("renders nothing when state is null or undefined", () => {
    const { container } = render(() => <RecordChangedBanner state={null} />);
    expect(container.textContent).toBe("");
  });

  it("renders changed copy with Show their changes button", () => {
    const onShowChanges = vi.fn();
    render(() => <RecordChangedBanner state="changed" onShowChanges={onShowChanges} />);

    const banner = screen.getByRole("status");
    expect(banner.textContent).toContain("Someone else changed this record.");
    const btn = screen.getByRole("button", { name: "Show their changes" });
    fireEvent.click(btn);
    expect(onShowChanges).toHaveBeenCalledTimes(1);
  });

  it("renders deleted copy without Show their changes button", () => {
    render(() => <RecordChangedBanner state="deleted" onShowChanges={() => {}} />);

    const banner = screen.getByRole("alert");
    expect(banner.textContent).toContain("Someone else deleted this record.");
    expect(screen.queryByRole("button", { name: "Show their changes" })).toBeNull();
  });
});
