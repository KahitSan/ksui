// Non-suspending async query primitive for SolidJS. Manages state with plain
// signals so reading `data()` never triggers an ancestor `<Suspense>` boundary.

import { createEffect, createSignal, onCleanup, type Accessor } from "solid-js";

export type SafeQueryStatus = "idle" | "initial" | "refreshing" | "ready" | "error";

export interface SafeQueryContext {
  signal: AbortSignal;
}

export interface CreateSafeQueryOptions<T> {
  /** Value returned before any fetch completes (and after reset when `keepPreviousData` is false). */
  initialValue?: T;
  /** Coalesce rapid source changes by waiting this many milliseconds before fetching. */
  debounceMs?: number;
  /** Retain the last loaded value during refreshes and falsy sources. Defaults to true. */
  keepPreviousData?: boolean;
}

export interface SafeQueryResult<T> {
  data: Accessor<T | undefined>;
  error: Accessor<unknown>;
  status: Accessor<SafeQueryStatus>;
  /** True only while loading with no loaded data yet. */
  isInitialLoading: Accessor<boolean>;
  /** True while refetching or reacting to a source change with previous data kept visible. */
  isRefreshing: Accessor<boolean>;
  isFetching: Accessor<boolean>;
  /** Immediately re-run the fetcher for the current truthy source without debouncing. */
  refetch: () => Promise<T | undefined>;
  /** Synchronously replace or transform `data()` for optimistic updates. */
  mutate: (next: T | undefined | ((prev: T | undefined) => T | undefined)) => void;
}

function isAbortError(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "name" in err &&
    (err as { name?: unknown }).name === "AbortError"
  );
}

export function createSafeQuery<S, T>(
  source: Accessor<S | false | null | undefined>,
  fetcher: (source: S, ctx: SafeQueryContext) => Promise<T>,
  options?: CreateSafeQueryOptions<T>,
): SafeQueryResult<T> {
  const keepPreviousData = options?.keepPreviousData ?? true;
  const debounceMs = Math.max(0, options?.debounceMs ?? 0);

  const [data, setData] = createSignal<T | undefined>(options?.initialValue);
  const [error, setError] = createSignal<unknown>(undefined);
  const [status, setStatus] = createSignal<SafeQueryStatus>("idle");

  let hasData = false;
  let activeReqId = 0;
  let activeController: AbortController | undefined;
  let debounceTimer: ReturnType<typeof setTimeout> | undefined;
  let lastSource: S | undefined;
  let hasSource = false;
  let disposed = false;

  const cancelActive = () => {
    if (debounceTimer !== undefined) {
      clearTimeout(debounceTimer);
      debounceTimer = undefined;
    }
    if (activeController) {
      activeController.abort();
      activeController = undefined;
    }
  };

  const resetToInitial = () => {
    hasData = false;
    setData(() => options?.initialValue);
  };

  const runFetch = async (src: S): Promise<T | undefined> => {
    if (disposed) return undefined;
    cancelActive();
    const reqId = ++activeReqId;
    const controller = new AbortController();
    activeController = controller;

    setError(undefined);
    setStatus(hasData ? "refreshing" : "initial");

    try {
      const result = await fetcher(src, { signal: controller.signal });
      if (disposed || reqId !== activeReqId || controller.signal.aborted) {
        return undefined;
      }
      activeController = undefined;
      hasData = true;
      setData(() => result);
      setError(undefined);
      setStatus("ready");
      return result;
    } catch (err) {
      if (disposed || reqId !== activeReqId || controller.signal.aborted || isAbortError(err)) {
        return undefined;
      }
      activeController = undefined;
      setError(() => err);
      setStatus("error");
      return undefined;
    }
  };

  createEffect(() => {
    const src = source();
    cancelActive();
    activeReqId++;

    if (src === false || src === null || src === undefined) {
      hasSource = false;
      lastSource = undefined;
      if (!keepPreviousData) resetToInitial();
      setError(undefined);
      setStatus("idle");
      return;
    }

    hasSource = true;
    lastSource = src;

    if (!keepPreviousData) resetToInitial();

    if (debounceMs > 0) {
      setError(undefined);
      setStatus(hasData ? "refreshing" : "initial");
      debounceTimer = setTimeout(() => {
        debounceTimer = undefined;
        void runFetch(src);
      }, debounceMs);
      return;
    }

    void runFetch(src);
  });

  onCleanup(() => {
    disposed = true;
    activeReqId++;
    cancelActive();
  });

  const refetch = async (): Promise<T | undefined> => {
    if (disposed || !hasSource || lastSource === undefined) return undefined;
    return runFetch(lastSource);
  };

  const mutate = (next: T | undefined | ((prev: T | undefined) => T | undefined)): void => {
    const value =
      typeof next === "function"
        ? (next as (prev: T | undefined) => T | undefined)(data())
        : next;
    hasData = value !== undefined;
    setData(() => value);
    if (status() === "initial" || status() === "error") {
      setError(undefined);
      setStatus("ready");
    }
  };

  return {
    data,
    error,
    status,
    isInitialLoading: () => status() === "initial",
    isRefreshing: () => status() === "refreshing",
    isFetching: () => status() === "initial" || status() === "refreshing",
    refetch,
    mutate,
  };
}
