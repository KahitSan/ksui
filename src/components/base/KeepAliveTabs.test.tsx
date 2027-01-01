import { cleanup, render, screen } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import KeepAliveTabs from "./KeepAliveTabs";

describe("KeepAliveTabs", () => {
  afterEach(() => {
    cleanup();
  });

  it("lazily mounts panels on first visit and preserves DOM node identity across switches", () => {
    const [active, setActive] = createSignal("one");
    const renderOne = vi.fn(() => <div data-testid="panel-one">Panel 1</div>);
    const renderTwo = vi.fn(() => <div data-testid="panel-two">Panel 2</div>);

    render(() => (
      <KeepAliveTabs
        activeKey={active()}
        scopeKey="scope-a"
        tabs={[
          { key: "one", render: renderOne },
          { key: "two", render: renderTwo },
        ]}
      />
    ));

    expect(renderOne).toHaveBeenCalledTimes(1);
    expect(renderTwo).not.toHaveBeenCalled();

    const nodeOneBefore = screen.getByTestId("panel-one");

    setActive("two");
    expect(renderTwo).toHaveBeenCalledTimes(1);
    expect(nodeOneBefore.closest("[role='tabpanel']")?.hasAttribute("hidden")).toBe(true);
    expect(screen.getByTestId("panel-two").closest("[role='tabpanel']")?.hasAttribute("hidden")).toBe(false);

    const nodeTwoBefore = screen.getByTestId("panel-two");

    setActive("one");
    expect(renderOne).toHaveBeenCalledTimes(1);
    expect(renderTwo).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("panel-one")).toBe(nodeOneBefore);
    expect(screen.getByTestId("panel-two")).toBe(nodeTwoBefore);
    expect(nodeOneBefore.closest("[role='tabpanel']")?.hasAttribute("hidden")).toBe(false);
    expect(nodeTwoBefore.closest("[role='tabpanel']")?.hasAttribute("hidden")).toBe(true);
  });

  it("clears visited panels and remounts cleanly when scopeKey changes", () => {
    const [active, setActive] = createSignal("one");
    const [scope, setScope] = createSignal("scope-a");
    const renderOne = vi.fn(() => <div data-testid="panel-one">Panel 1</div>);
    const renderTwo = vi.fn(() => <div data-testid="panel-two">Panel 2</div>);

    render(() => (
      <KeepAliveTabs
        activeKey={active()}
        scopeKey={scope()}
        tabs={[
          { key: "one", render: renderOne },
          { key: "two", render: renderTwo },
        ]}
      />
    ));

    const firstNodeOne = screen.getByTestId("panel-one");
    setActive("two");
    expect(renderTwo).toHaveBeenCalledTimes(1);

    setScope("scope-b");
    // Unvisited panel "one" is evicted and panel "two" is freshly remounted.
    expect(screen.queryByTestId("panel-one")).toBeNull();
    expect(renderTwo).toHaveBeenCalledTimes(2);

    setActive("one");
    expect(renderOne).toHaveBeenCalledTimes(2);
    expect(screen.getByTestId("panel-one")).not.toBe(firstNodeOne);
  });
});
