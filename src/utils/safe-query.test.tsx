import { afterEach, describe, expect, it, vi } from "vitest";
import { createSignal, Suspense } from "solid-js";
import { cleanup, render, screen } from "@solidjs/testing-library";
import { createSafeQuery } from "./safe-query";

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("createSafeQuery", () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("never triggers an ancestor Suspense boundary while loading", async () => {
    const first = deferred<string>();
    render(() => (
      <Suspense fallback={<div data-testid="suspense-hit">suspended</div>}>
        {(() => {
          const query = createSafeQuery(
            () => "key-1",
            () => first.promise,
          );
          return (
            <div>
              <span data-testid="status">{query.status()}</span>
              <span data-testid="value">{query.data() ?? "empty"}</span>
            </div>
          );
        })()}
      </Suspense>
    ));

    expect(screen.queryByTestId("suspense-hit")).toBeNull();
    expect(screen.getByTestId("status").textContent).toBe("initial");
    expect(screen.getByTestId("value").textContent).toBe("empty");

    first.resolve("ready-value");
    await vi.waitFor(() => {
      expect(screen.getByTestId("status").textContent).toBe("ready");
      expect(screen.getByTestId("value").textContent).toBe("ready-value");
    });
    expect(screen.queryByTestId("suspense-hit")).toBeNull();
  });

  it("distinguishes initial loading from refreshing and keeps previous data by default", async () => {
    const first = deferred<string>();
    const second = deferred<string>();
    const third = deferred<string>();
    const [key, setKey] = createSignal("a");
    let query!: ReturnType<typeof createSafeQuery<string, string>>;

    let call = 0;
    render(() => {
      query = createSafeQuery(key, () => {
        call += 1;
        if (call === 1) return first.promise;
        if (call === 2) return second.promise;
        return third.promise;
      });
      return <div data-testid="val">{query.data() ?? ""}</div>;
    });

    expect(query.isInitialLoading()).toBe(true);
    expect(query.isRefreshing()).toBe(false);
    expect(query.data()).toBeUndefined();

    first.resolve("first");
    await vi.waitFor(() => expect(query.status()).toBe("ready"));
    expect(query.data()).toBe("first");

    setKey("b");
    expect(query.isInitialLoading()).toBe(false);
    expect(query.isRefreshing()).toBe(true);
    expect(query.data()).toBe("first");

    second.resolve("second");
    await vi.waitFor(() => expect(query.data()).toBe("second"));
    expect(query.status()).toBe("ready");

    void query.refetch();
    expect(query.isInitialLoading()).toBe(false);
    expect(query.isRefreshing()).toBe(true);
    expect(query.data()).toBe("second");
    third.resolve("third");
    await vi.waitFor(() => expect(query.data()).toBe("third"));
  });

  it("resets to initialValue and sets isInitialLoading when keepPreviousData is false", async () => {
    const first = deferred<string[]>();
    const second = deferred<string[]>();
    const [key, setKey] = createSignal("one");
    let query!: ReturnType<typeof createSafeQuery<string, string[]>>;

    render(() => {
      query = createSafeQuery(
        key,
        (k) => (k === "one" ? first.promise : second.promise),
        { initialValue: [], keepPreviousData: false },
      );
      return <div />;
    });

    expect(query.isInitialLoading()).toBe(true);
    expect(query.data()).toEqual([]);

    first.resolve(["alpha"]);
    await vi.waitFor(() => expect(query.data()).toEqual(["alpha"]));
    expect(query.isInitialLoading()).toBe(false);

    setKey("two");
    expect(query.data()).toEqual([]);
    expect(query.isInitialLoading()).toBe(true);
    expect(query.isRefreshing()).toBe(false);

    second.resolve(["beta"]);
    await vi.waitFor(() => expect(query.data()).toEqual(["beta"]));
    expect(query.status()).toBe("ready");
  });

  it("skips fetching and sets idle status when source is falsy", async () => {
    const fetcher = vi.fn(async (s: string) => `loaded:${s}`);
    const [srcKeep, setSrcKeep] = createSignal<string | false | null | undefined>(false);
    const [srcReset, setSrcReset] = createSignal<string | false | null | undefined>(null);
    let qKeep!: ReturnType<typeof createSafeQuery<string, string>>;
    let qReset!: ReturnType<typeof createSafeQuery<string, string>>;

    render(() => {
      qKeep = createSafeQuery(srcKeep, fetcher);
      qReset = createSafeQuery(srcReset, fetcher, {
        initialValue: "init",
        keepPreviousData: false,
      });
      return <div />;
    });

    expect(qKeep.status()).toBe("idle");
    expect(qReset.status()).toBe("idle");
    expect(fetcher).not.toHaveBeenCalled();

    setSrcKeep("x");
    setSrcReset("y");
    await vi.waitFor(() => {
      expect(qKeep.data()).toBe("loaded:x");
      expect(qReset.data()).toBe("loaded:y");
    });

    const calls = fetcher.mock.calls.length;
    setSrcKeep(undefined);
    setSrcReset(false);
    expect(qKeep.status()).toBe("idle");
    expect(qKeep.data()).toBe("loaded:x");
    expect(qReset.status()).toBe("idle");
    expect(qReset.data()).toBe("init");
    expect(fetcher).toHaveBeenCalledTimes(calls);
  });

  it("coalesces debounced requests and aborts/discards stale out-of-order responses", async () => {
    vi.useFakeTimers();
    const signals: AbortSignal[] = [];
    const pendings = new Map<string, ReturnType<typeof deferred<string>>>();
    const fetcher = vi.fn((term: string, ctx: { signal: AbortSignal }) => {
      signals.push(ctx.signal);
      const d = deferred<string>();
      pendings.set(term, d);
      return d.promise;
    });
    const [term, setTerm] = createSignal("a");
    let query!: ReturnType<typeof createSafeQuery<string, string>>;

    render(() => {
      query = createSafeQuery(term, fetcher, { debounceMs: 100 });
      return <div />;
    });

    setTerm("ab");
    setTerm("abc");
    vi.advanceTimersByTime(99);
    expect(fetcher).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher).toHaveBeenLastCalledWith("abc", expect.objectContaining({ signal: expect.any(AbortSignal) }));

    setTerm("abcd");
    vi.advanceTimersByTime(100);
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(signals[0]!.aborted).toBe(true);
    expect(signals[1]!.aborted).toBe(false);

    pendings.get("abcd")!.resolve("result-abcd");
    await Promise.resolve();
    await Promise.resolve();
    expect(query.data()).toBe("result-abcd");

    pendings.get("abc")!.resolve("stale-abc");
    await Promise.resolve();
    await Promise.resolve();
    expect(query.data()).toBe("result-abcd");
  });

  it("supports synchronous mutate() optimistic updates and error recovery via refetch()", async () => {
    let shouldFail = false;
    const fetcher = vi.fn(async () => {
      if (shouldFail) throw new Error("boom");
      return ["server-1"];
    });
    let query!: ReturnType<typeof createSafeQuery<boolean, string[]>>;

    render(() => {
      query = createSafeQuery(() => true, fetcher);
      return <div />;
    });

    await vi.waitFor(() => expect(query.data()).toEqual(["server-1"]));

    query.mutate((prev) => [...(prev ?? []), "optimistic-2"]);
    expect(query.data()).toEqual(["server-1", "optimistic-2"]);
    expect(query.isInitialLoading()).toBe(false);
    expect(query.status()).toBe("ready");

    shouldFail = true;
    await query.refetch();
    expect(query.status()).toBe("error");
    expect(query.error()).toBeInstanceOf(Error);
    expect(query.data()).toEqual(["server-1", "optimistic-2"]);

    query.mutate(["recovered"]);
    expect(query.status()).toBe("ready");
    expect(query.error()).toBeUndefined();
    expect(query.data()).toEqual(["recovered"]);

    shouldFail = false;
    await query.refetch();
    expect(query.status()).toBe("ready");
    expect(query.error()).toBeUndefined();
    expect(query.data()).toEqual(["server-1"]);
  });
});
