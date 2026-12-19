import { createRoot } from "solid-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRetryableLoad } from "./retryable-load";

async function flush() {
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
}

describe("createRetryableLoad", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("auto-retries retryable failures with 2s, 5s, 15s backoff and stops after 3 retries", async () => {
    const load = vi.fn().mockRejectedValue(new TypeError("Failed to fetch"));
    let dispose!: () => void;

    const state = createRoot((d) => {
      dispose = d;
      return createRetryableLoad({ load });
    });

    await flush();
    expect(load).toHaveBeenCalledTimes(1);
    expect(state.errorMessage()).toBe("No internet connection");

    // First auto-retry at 2000ms
    await vi.advanceTimersByTimeAsync(1999);
    expect(load).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    await flush();
    expect(load).toHaveBeenCalledTimes(2);
    expect(state.retryCount()).toBe(1);

    // Second auto-retry at 5000ms
    await vi.advanceTimersByTimeAsync(4999);
    expect(load).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(1);
    await flush();
    expect(load).toHaveBeenCalledTimes(3);
    expect(state.retryCount()).toBe(2);

    // Third auto-retry at 15000ms
    await vi.advanceTimersByTimeAsync(14999);
    expect(load).toHaveBeenCalledTimes(3);
    await vi.advanceTimersByTimeAsync(1);
    await flush();
    expect(load).toHaveBeenCalledTimes(4);
    expect(state.retryCount()).toBe(3);

    // No further automatic retries
    await vi.advanceTimersByTimeAsync(60_000);
    expect(load).toHaveBeenCalledTimes(4);

    dispose();
  });

  it("does not auto-retry 400/401/403/404/422 errors", async () => {
    for (const status of [400, 401, 403, 404, 422]) {
      const load = vi.fn().mockRejectedValue({ status });
      let dispose!: () => void;
      const state = createRoot((d) => {
        dispose = d;
        return createRetryableLoad({ load });
      });

      await flush();
      expect(load).toHaveBeenCalledTimes(1);
      expect(state.isRetryable()).toBe(false);

      await vi.advanceTimersByTimeAsync(60_000);
      expect(load).toHaveBeenCalledTimes(1);
      dispose();
    }
  });

  it("retries immediately on online event when in error state", async () => {
    let shouldFail = true;
    const load = vi.fn(async () => {
      if (shouldFail) throw new TypeError("Failed to fetch");
      return "ok";
    });
    let dispose!: () => void;

    const state = createRoot((d) => {
      dispose = d;
      return createRetryableLoad({ load });
    });

    await flush();
    expect(load).toHaveBeenCalledTimes(1);
    expect(state.errorMessage()).toBe("No internet connection");

    shouldFail = false;
    window.dispatchEvent(new Event("online"));
    await flush();

    expect(load).toHaveBeenCalledTimes(2);
    expect(state.data()).toBe("ok");
    expect(state.errorMessage()).toBeNull();
    dispose();
  });

  it("retries once on focus/visibilitychange when in error state and cleans up listeners", async () => {
    const load = vi.fn().mockRejectedValue({ status: 503 });
    let dispose!: () => void;

    createRoot((d) => {
      dispose = d;
      return createRetryableLoad({ load });
    });

    await flush();
    expect(load).toHaveBeenCalledTimes(1);

    window.dispatchEvent(new Event("focus"));
    await flush();
    expect(load).toHaveBeenCalledTimes(2);

    Object.defineProperty(document, "visibilityState", {
      value: "visible",
      configurable: true,
    });
    document.dispatchEvent(new Event("visibilitychange"));
    await flush();
    expect(load).toHaveBeenCalledTimes(3);

    dispose();

    // After cleanup, events and timers must not trigger loads
    window.dispatchEvent(new Event("online"));
    window.dispatchEvent(new Event("focus"));
    document.dispatchEvent(new Event("visibilitychange"));
    await vi.advanceTimersByTimeAsync(60_000);
    expect(load).toHaveBeenCalledTimes(3);
  });
});
