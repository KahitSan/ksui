import { fireEvent, render, screen } from "@solidjs/testing-library";
import { describe, expect, it, vi } from "vitest";
import { LOAD_ERROR_COPY, type LoadErrorScenario } from "../../utils/load-error";
import LoadErrorState from "./LoadErrorState";

const ALL_SCENARIOS: LoadErrorScenario[] = [
  "upgrade",
  "network",
  "offline",
  "server",
  "forbidden",
  "not-found",
  "rate-limit",
  "generic",
];

describe("LoadErrorState", () => {
  it("renders centered illustrated page variant by default with Try again button", () => {
    const onRetry = vi.fn();
    render(() => (
      <LoadErrorState
        error={new TypeError("Failed to fetch")}
        resourceLabel="clients"
        onRetry={onRetry}
      />
    ));

    const alert = screen.getByRole("alert");
    expect(alert.getAttribute("data-variant")).toBe("page");
    expect(alert.getAttribute("data-scenario")).toBe("network");
    expect(alert.textContent).toContain(LOAD_ERROR_COPY.network.message);
    expect(alert.textContent?.toLowerCase()).not.toContain("failed to fetch");
    expect(alert.querySelector("svg[data-illustration-scenario='network']")).not.toBeNull();

    const btn = screen.getByRole("button", { name: "Try again loading clients" });
    expect(btn.textContent).toContain("Try again");
    fireEvent.click(btn);
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("keeps compact prop backward-compatible with inline layout", () => {
    render(() => (
      <LoadErrorState
        compact
        error={new TypeError("Failed to fetch")}
        resourceLabel="clients"
        onRetry={() => {}}
      />
    ));

    const alert = screen.getByRole("alert");
    expect(alert.getAttribute("data-variant")).toBe("inline");
    expect(alert.textContent).toContain("No internet connection");
    expect(alert.querySelector("svg[data-illustration-scenario]")).toBeNull();
  });

  it("supports explicit variant='inline'", () => {
    render(() => <LoadErrorState variant="inline" error={404} onRetry={() => {}} />);

    const alert = screen.getByRole("alert");
    expect(alert.getAttribute("data-variant")).toBe("inline");
    expect(alert.textContent).toContain("This item was not found");
  });

  it("renders SVG illustration and friendly copy for every scenario", () => {
    for (const scenario of ALL_SCENARIOS) {
      const { unmount } = render(() => (
        <LoadErrorState scenario={scenario} error={new Error("raw error")} onRetry={() => {}} />
      ));
      const alert = screen.getByRole("alert");
      expect(alert.getAttribute("data-scenario")).toBe(scenario);
      expect(alert.textContent).toContain(LOAD_ERROR_COPY[scenario].title);
      expect(alert.textContent).toContain(LOAD_ERROR_COPY[scenario].message);
      expect(alert.querySelector(`svg[data-illustration-scenario='${scenario}']`)).not.toBeNull();
      unmount();
    }
  });

  it("disables Try again button and shows Trying… while retrying", () => {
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

  it("renders optional secondaryAction and triggers its callback", () => {
    const onSecondary = vi.fn();
    render(() => (
      <LoadErrorState
        error={500}
        onRetry={() => {}}
        secondaryAction={{ label: "Reload page", onClick: onSecondary }}
      />
    ));

    const btn = screen.getByRole("button", { name: "Reload page" });
    fireEvent.click(btn);
    expect(onSecondary).toHaveBeenCalledTimes(1);
  });

  it("renders optional technicalDetails inside a collapsed details toggle", () => {
    render(() => (
      <LoadErrorState
        error='Failed to load plugin UI: plugin "finance" is not verified'
        technicalDetails='ERR_PLUGIN_UNVERIFIED (plugin="finance")'
        onRetry={() => {}}
      />
    ));

    const details = screen.getByTestId("load-error-state-details") as HTMLDetailsElement;
    expect(details.tagName).toBe("DETAILS");
    expect(details.open).toBe(false);
    expect(details.querySelector("summary")?.textContent).toContain("Technical details");
    expect(details.textContent).toContain('ERR_PLUGIN_UNVERIFIED (plugin="finance")');
  });
});
