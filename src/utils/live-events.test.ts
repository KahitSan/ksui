import { createRoot, createSignal } from "solid-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { _resetLiveEventsForTest, useLiveResource } from "./live-events";

class MockEventSource {
  static instances: MockEventSource[] = [];
  url: string;
  closed = false;
  private listeners = new Map<string, Set<EventListener>>();

  constructor(url: string) {
    this.url = url;
    MockEventSource.instances.push(this);
  }

  addEventListener(type: string, listener: EventListener) {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type)!.add(listener);
  }

  removeEventListener(type: string, listener: EventListener) {
    this.listeners.get(type)?.delete(listener);
  }

  emit(type: string, data?: unknown) {
    const evt = new MessageEvent(type, {
      data: typeof data === "string" ? data : JSON.stringify(data),
    });
    for (const listener of this.listeners.get(type) ?? []) {
      listener(evt);
    }
  }

  close() {
    this.closed = true;
  }
}

describe("useLiveEvents / useLiveResource", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    MockEventSource.instances = [];
    vi.stubGlobal("EventSource", MockEventSource);
  });

  afterEach(() => {
    _resetLiveEventsForTest();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("shares a single EventSource per tab and closes it when the last subscriber disposes", () => {
    const onReloadA = vi.fn();
    const onReloadB = vi.fn();
    let disposeA!: () => void;
    let disposeB!: () => void;

    createRoot((d) => {
      disposeA = d;
      useLiveResource({ resource: "clients", onReload: onReloadA });
    });
    createRoot((d) => {
      disposeB = d;
      useLiveResource({ resource: "transactions", onReload: onReloadB });
    });

    expect(MockEventSource.instances).toHaveLength(1);
    const es = MockEventSource.instances[0]!;
    expect(es.url).toBe("/api/events");
    expect(es.closed).toBe(false);

    disposeA();
    expect(es.closed).toBe(false);

    disposeB();
    expect(es.closed).toBe(true);
  });

  it("debounces burst events for the same resource within 500ms into one reload", () => {
    const onReload = vi.fn();
    let dispose!: () => void;

    createRoot((d) => {
      dispose = d;
      useLiveResource({ resource: "clients", onReload });
    });

    const es = MockEventSource.instances[0]!;
    es.emit("change", { resource: "clients", action: "created", workspaceId: 3 });
    vi.advanceTimersByTime(200);
    es.emit("change", { resource: "clients", action: "updated", workspaceId: 3 });
    vi.advanceTimersByTime(200);
    es.emit("change", { resource: "clients", action: "deleted", workspaceId: 3 });

    expect(onReload).not.toHaveBeenCalled();

    vi.advanceTimersByTime(499);
    expect(onReload).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(onReload).toHaveBeenCalledTimes(1);
    expect(onReload).toHaveBeenCalledWith("event", {
      resource: "clients",
      action: "deleted",
      workspaceId: 3,
    });

    dispose();
  });

  it("triggers a single reload on reconnect hello after a prior drop, and on browser online", () => {
    const onReload = vi.fn();
    let dispose!: () => void;

    createRoot((d) => {
      dispose = d;
      useLiveResource({ resource: "clients", onReload });
    });

    const es = MockEventSource.instances[0]!;

    // Initial hello does not trigger a catch-up reload
    es.emit("hello", {});
    expect(onReload).not.toHaveBeenCalled();

    // Drop and reconnect hello triggers one reload
    es.emit("error");
    es.emit("hello", {});
    expect(onReload).toHaveBeenCalledTimes(1);
    expect(onReload).toHaveBeenLastCalledWith("reconnect");

    // Browser online event also triggers reload
    window.dispatchEvent(new Event("online"));
    expect(onReload).toHaveBeenCalledTimes(2);
    expect(onReload).toHaveBeenLastCalledWith("online");

    dispose();
  });

  it("filters out events from a different workspaceId", () => {
    const onReload = vi.fn();
    let dispose!: () => void;

    createRoot((d) => {
      dispose = d;
      useLiveResource({ resource: "clients", workspaceId: 3, onReload });
    });

    const es = MockEventSource.instances[0]!;
    es.emit("change", { resource: "clients", action: "updated", workspaceId: 99 });
    vi.advanceTimersByTime(600);
    expect(onReload).not.toHaveBeenCalled();

    es.emit("change", { resource: "clients", action: "updated", workspaceId: 3 });
    vi.advanceTimersByTime(500);
    expect(onReload).toHaveBeenCalledTimes(1);

    dispose();
  });

  it("closes and reconnects EventSource when reactive url accessor changes", () => {
    const onReload = vi.fn();
    const [url, setUrl] = createSignal("/api/events?ws=3");
    let dispose!: () => void;

    createRoot((d) => {
      dispose = d;
      useLiveResource({ resource: "clients", url, onReload });
    });

    expect(MockEventSource.instances).toHaveLength(1);
    const first = MockEventSource.instances[0]!;
    expect(first.url).toBe("/api/events?ws=3");
    expect(first.closed).toBe(false);

    setUrl("/api/events?ws=11");
    expect(first.closed).toBe(true);
    expect(MockEventSource.instances).toHaveLength(2);
    const second = MockEventSource.instances[1]!;
    expect(second.url).toBe("/api/events?ws=11");
    expect(second.closed).toBe(false);

    dispose();
    expect(second.closed).toBe(true);
  });
});
