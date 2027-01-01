// Non-suspending async query primitive for SolidJS. Manages state with plain
// signals so reading `data()` never triggers an ancestor `<Suspense>` boundary.

import { createEffect, createSignal, onCleanup, untrack, type Accessor } from "solid-js";

export type SafeQueryStatus = "idle" | "initial" | "refreshing" | "ready" | "error";

export interface SafeQueryContext {
  signal: AbortSignal;
}

export interface CreateSafeQueryOptions<T, S = unknown> {
  /** Value returned before any fetch completes (and after reset when `keepPreviousData` is false). */
  initialValue?: T;
  /** Coalesce rapid source changes by waiting this many milliseconds before fetching. */
  debounceMs?: number;
  /** Retain the last loaded value during refreshes and falsy sources. Defaults to true. */
  keepPreviousData?: boolean;
  /** Optional canonical key serializer to avoid refetches on fresh object or Set identities. */
  key?: (source: NonNullable<S>) => string;
  /** Coalesce identical concurrent fetches across subscribers. Defaults to true. */
  dedupeInFlight?: boolean;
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

const LOOP_WINDOW_MS = 1_500;
const LOOP_MAX_HITS = 4;

interface InFlightEntry {
  promise: Promise<unknown>;
  controller: AbortController;
  refs: number;
}

// Scope in-flight coalescing per fetcher function so unrelated queries sharing
// the same source value (for example a numeric tenant id) never collide.
let inFlightByFetcher = new WeakMap<Function, Map<string, InFlightEntry>>();

function getInFlightMap(fetcher: Function): Map<string, InFlightEntry> {
  let map = inFlightByFetcher.get(fetcher);
  if (!map) {
    map = new Map();
    inFlightByFetcher.set(fetcher, map);
  }
  return map;
}

function isAbortError(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "name" in err &&
    (err as { name?: unknown }).name === "AbortError"
  );
}

function isDevRuntime(): boolean {
  return Boolean((import.meta as { env?: { DEV?: boolean } }).env?.DEV);
}

function canonicalKey(value: unknown, seen = new WeakSet<object>()): string {
  if (value === null) return "null";
  if (value === undefined) return "undefined";
  if (typeof value === "number") {
    if (Number.isNaN(value)) return "num:NaN";
    return Object.is(value, -0) ? "num:-0" : `num:${value}`;
  }
  if (typeof value !== "object") return `${typeof value}:${JSON.stringify(value) ?? String(value)}`;
  if (seen.has(value)) return "[Circular]";
  seen.add(value);
  try {
    if (value instanceof Date) return `Date(${value.getTime()})`;
    if (value instanceof RegExp) return `RegExp(${value.toString()})`;
    if (value instanceof URL) return `URL(${value.href})`;
    if (value instanceof Map) {
      const entries = [...value.entries()]
        .map(([k, v]) => `${canonicalKey(k, seen)}:${canonicalKey(v, seen)}`)
        .sort((a, b) => a.localeCompare(b));
      return `Map([${entries.join(",")}])`;
    }
    if (value instanceof Set) {
      const items = [...value].map((v) => canonicalKey(v, seen)).sort((a, b) => a.localeCompare(b));
      return `Set([${items.join(",")}])`;
    }
    if (Array.isArray(value)) {
      return `[${value.map((v) => canonicalKey(v, seen)).join(",")}]`;
    }
    const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) =>
      a.localeCompare(b),
    );
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalKey(v, seen)}`).join(",")}}`;
  } finally {
    seen.delete(value);
  }
}

export function createSafeQuery<S, T>(
  source: Accessor<S | false | null | undefined>,
  fetcher: (source: S, ctx: SafeQueryContext) => Promise<T>,
  options?: CreateSafeQueryOptions<T, S>,
): SafeQueryResult<T> {
  const keepPreviousData = options?.keepPreviousData ?? true;
  const debounceMs = Math.max(0, options?.debounceMs ?? 0);
  const keyFn = options?.key ?? canonicalKey;
  const dedupeInFlight = options?.dedupeInFlight ?? true;

  const [data, setData] = createSignal<T | undefined>(options?.initialValue);
  const [error, setError] = createSignal<unknown>(undefined);
  const [status, setStatus] = createSignal<SafeQueryStatus>("idle");

  let hasData = false;
  let activeReqId = 0;
  let activeRelease: (() => void) | undefined;
  let debounceTimer: ReturnType<typeof setTimeout> | undefined;
  let lastSource: S | undefined;
  let lastKey = "";
  let hasSource = false;
  let disposed = false;
  const loopTimestamps = new Map<string, number[]>();

  const cancelActive = () => {
    if (debounceTimer !== undefined) {
      clearTimeout(debounceTimer);
      debounceTimer = undefined;
    }
    if (activeRelease) {
      const release = activeRelease;
      activeRelease = undefined;
      release();
    }
  };

  const resetToInitial = () => {
    hasData = false;
    setData(() => options?.initialValue);
  };

  const runFetch = async (src: S, cacheKey: string, allowDedupe: boolean): Promise<T | undefined> => {
    if (disposed) return undefined;
    cancelActive();
    const reqId = ++activeReqId;

    if (isDevRuntime()) {
      const now = Date.now();
      const hits = (loopTimestamps.get(cacheKey) ?? []).filter((t) => now - t < LOOP_WINDOW_MS);
      hits.push(now);
      loopTimestamps.set(cacheKey, hits);
      if (hits.length >= LOOP_MAX_HITS) {
        console.error(
          `[createSafeQuery] Loop circuit breaker tripped for key=${cacheKey} (${hits.length} calls in ${LOOP_WINDOW_MS}ms)`,
        );
        setStatus(hasData ? "ready" : "error");
        return undefined;
      }
    }

    setError(undefined);
    setStatus(hasData ? "refreshing" : "initial");

    let cancelled = false;
    let entry: InFlightEntry;
    let map: Map<string, InFlightEntry> | undefined;
    const useDedupe = allowDedupe && dedupeInFlight;

    if (useDedupe) {
      map = getInFlightMap(fetcher);
      const existing = map.get(cacheKey);
      if (existing) {
        existing.refs += 1;
        entry = existing;
      } else {
        const controller = new AbortController();
        const promise = untrack(() => fetcher(src, { signal: controller.signal }));
        entry = { promise, controller, refs: 1 };
        map.set(cacheKey, entry);
        const cleanup = () => {
          if (map!.get(cacheKey) === entry) map!.delete(cacheKey);
        };
        // Handle both fulfillment and rejection so derived cleanup never rejects unhandled.
        entry.promise.then(cleanup, cleanup);
      }
    } else {
      const controller = new AbortController();
      const promise = untrack(() => fetcher(src, { signal: controller.signal }));
      entry = { promise, controller, refs: 1 };
    }

    let released = false;
    const release = () => {
      if (released) return;
      released = true;
      cancelled = true;
      entry.refs -= 1;
      if (entry.refs <= 0) {
        entry.controller.abort();
        if (map && map.get(cacheKey) === entry) {
          map.delete(cacheKey);
        }
      }
    };
    activeRelease = release;

    try {
      const result = (await entry.promise) as T;
      if (disposed || reqId !== activeReqId || cancelled) {
        return undefined;
      }
      activeRelease = undefined;
      hasData = true;
      setData(() => result);
      setError(undefined);
      setStatus("ready");
      return result;
    } catch (err) {
      if (disposed || reqId !== activeReqId || cancelled || isAbortError(err)) {
        return undefined;
      }
      activeRelease = undefined;
      // Preserve previously loaded data alongside the error state.
      setError(() => err);
      setStatus("error");
      return undefined;
    }
  };

  createEffect(() => {
    const src = source();

    if (src === false || src === null || src === undefined) {
      cancelActive();
      activeReqId++;
      hasSource = false;
      lastSource = undefined;
      lastKey = "";
      if (!keepPreviousData) resetToInitial();
      setError(undefined);
      setStatus("idle");
      return;
    }

    const nextKey = keyFn(src as NonNullable<S>);
    if (hasSource && (Object.is(src, lastSource) || nextKey === lastKey)) {
      return;
    }

    cancelActive();
    activeReqId++;
    hasSource = true;
    lastSource = src;
    lastKey = nextKey;

    if (!keepPreviousData) resetToInitial();

    if (debounceMs > 0) {
      setError(undefined);
      setStatus(hasData ? "refreshing" : "initial");
      debounceTimer = setTimeout(() => {
        debounceTimer = undefined;
        void untrack(() => runFetch(src, nextKey, true));
      }, debounceMs);
      return;
    }

    void untrack(() => runFetch(src, nextKey, true));
  });

  onCleanup(() => {
    disposed = true;
    activeReqId++;
    cancelActive();
  });

  const refetch = async (): Promise<T | undefined> => {
    if (disposed || !hasSource || lastSource === undefined) return undefined;
    const key = lastKey || keyFn(lastSource as NonNullable<S>);
    return untrack(() => runFetch(lastSource as S, key, false));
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

/** Clear shared in-flight state (intended for tests). */
export function _resetSafeQueryForTest(): void {
  inFlightByFetcher = new WeakMap();
}
