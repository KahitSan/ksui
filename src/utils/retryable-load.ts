// SolidJS helper for loading async data with automatic backoff retry,
// online/focus recovery, and full listener/timer cleanup.

import { createEffect, createMemo, createSignal, onCleanup, untrack, type Accessor } from "solid-js";
import { formatLoadError, isRetryableLoadError } from "./load-error";

export const RETRY_BACKOFF_MS = [2000, 5000, 15000] as const;

export interface CreateRetryableLoadOptions<T> {
  /** Async loader function. Rejecting triggers error classification and retry. */
  load: () => Promise<T>;
  /** Backoff schedule in milliseconds for automatic retries. Defaults to 2s, 5s, 15s. */
  backoffMs?: readonly number[];
  /** Run immediately when created. Defaults to true. */
  immediate?: boolean;
  /** Retry immediately when the browser fires `online` while in error state. Defaults to true. */
  retryOnOnline?: boolean;
  /** Retry once when the tab becomes visible or window regains focus while in error state. Defaults to true. */
  retryOnFocus?: boolean;
  /** Optional callback fired with loaded data on success. */
  onSuccess?: (data: T) => void;
  /** Optional callback fired with the raw error on failure. */
  onError?: (error: unknown) => void;
}

export interface RetryableLoadState<T> {
  data: Accessor<T | undefined>;
  error: Accessor<unknown>;
  errorMessage: Accessor<string | null>;
  loading: Accessor<boolean>;
  retrying: Accessor<boolean>;
  retryCount: Accessor<number>;
  isRetryable: Accessor<boolean>;
  /** Manually retry now, resetting the automatic retry budget. */
  retry: () => Promise<void>;
  /** Alias for running a fresh load now. */
  reload: () => Promise<void>;
}

export function createRetryableLoad<T>(
  options: CreateRetryableLoadOptions<T>,
): RetryableLoadState<T> {
  const backoff = options.backoffMs ?? RETRY_BACKOFF_MS;
  const retryOnOnline = options.retryOnOnline ?? true;
  const retryOnFocus = options.retryOnFocus ?? true;

  const [data, setData] = createSignal<T | undefined>(undefined);
  const [error, setError] = createSignal<unknown>(null);
  const [loading, setLoading] = createSignal(false);
  const [retrying, setRetrying] = createSignal(false);
  const [retryCount, setRetryCount] = createSignal(0);

  let timer: ReturnType<typeof setTimeout> | undefined;
  let activeToken = 0;
  let inFlight = false;
  let disposed = false;

  const hasError = () => error() !== null && error() !== undefined;
  const errorMessage = createMemo(() => (hasError() ? formatLoadError(error()) : null));
  const isRetryable = createMemo(() => (hasError() ? isRetryableLoadError(error()) : false));

  const clearTimer = () => {
    if (timer !== undefined) {
      clearTimeout(timer);
      timer = undefined;
    }
  };

  const scheduleNextRetry = () => {
    clearTimer();
    const attempt = retryCount();
    if (disposed || attempt >= backoff.length) return;
    const delay = backoff[attempt]!;
    timer = setTimeout(() => {
      timer = undefined;
      if (disposed || !hasError() || inFlight) return;
      setRetryCount((n) => n + 1);
      void execute(true);
    }, delay);
  };

  const execute = async (isRetryAttempt: boolean): Promise<void> => {
    if (disposed) return;
    clearTimer();
    const token = ++activeToken;
    inFlight = true;
    setLoading(true);
    setRetrying(isRetryAttempt);

    try {
      const result = await options.load();
      if (disposed || token !== activeToken) return;
      setData(() => result);
      setError(null);
      setRetryCount(0);
      options.onSuccess?.(result);
    } catch (err) {
      if (disposed || token !== activeToken) return;
      setError(err);
      options.onError?.(err);
      if (isRetryableLoadError(err)) {
        scheduleNextRetry();
      }
    } finally {
      if (!disposed && token === activeToken) {
        inFlight = false;
        setLoading(false);
        setRetrying(false);
      }
    }
  };

  const retry = async (): Promise<void> => {
    if (disposed) return;
    setRetryCount(0);
    await execute(true);
  };

  const handleReconnect = () => {
    if (disposed || !hasError() || inFlight) return;
    clearTimer();
    setRetryCount(0);
    void execute(true);
  };

  const handleVisibilityChange = () => {
    if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
    handleReconnect();
  };

  if (typeof window !== "undefined") {
    if (retryOnOnline) {
      window.addEventListener("online", handleReconnect);
    }
    if (retryOnFocus) {
      window.addEventListener("focus", handleReconnect);
      if (typeof document !== "undefined") {
        document.addEventListener("visibilitychange", handleVisibilityChange);
      }
    }
  }

  onCleanup(() => {
    disposed = true;
    activeToken++;
    clearTimer();
    if (typeof window !== "undefined") {
      if (retryOnOnline) {
        window.removeEventListener("online", handleReconnect);
      }
      if (retryOnFocus) {
        window.removeEventListener("focus", handleReconnect);
        if (typeof document !== "undefined") {
          document.removeEventListener("visibilitychange", handleVisibilityChange);
        }
      }
    }
  });

  let initialStarted = false;
  createEffect(() => {
    if (initialStarted || options.immediate === false) return;
    initialStarted = true;
    void untrack(() => execute(false));
  });

  return {
    data,
    error,
    errorMessage,
    loading,
    retrying,
    retryCount,
    isRetryable,
    retry,
    reload: retry,
  };
}
