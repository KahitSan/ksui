import { fireEvent, render, screen } from "@solidjs/testing-library";
import { describe, expect, it, vi } from "vitest";
import LoadErrorState from "./LoadErrorState";

describe("LoadErrorState", () => {
  it("renders plain-word error with accessible Try again button", () => {
    const onRetry = vi.fn();
    render(() => (
      <LoadErrorState
        error={new TypeError("Failed to fetch")}
        resourceLabel="clients"
        onRetry={onRetry}
      />
    ));

    const alert = screen.getByRole("alert");
    expect(alert.textContent).toContain("No internet connection");
    expect(alert.textContent?.toLowerCase()).not.toContain("failed to fetch");

    const btn = screen.getByRole("button", { name: "Try again loading clients" });
    expect(btn.textContent).toContain("Try again");
    fireEvent.click(btn);
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("disables button and shows Trying… while retrying", () => {
    render(() => (
      <LoadErrorState
        error={{ status: 503 }}
        resourceLabel="clients"
        retrying
        onRetry={() => {}}
      />
    ));

    const btn = screen.getByRole("button", { name: "Trying to load clients" }) as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
    expect(btn.textContent).toContain("Trying…");
  });
});
