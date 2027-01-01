// Shared popup engine for ComboBox: debounced search, stale-response guard,
// and popup lifecycle delegated to createPopupLayer.

import { createEffect, createSignal, onCleanup, untrack } from "solid-js";
import { createPopupLayer } from "../../behaviors/popup-layer";
import { formatLoadError } from "../../utils/load-error";

const POPUP_MAX_HEIGHT = 360;
const POPUP_MIN_WIDTH = 320;
const SEARCH_DEBOUNCE_MS = 200;

export function createPickerPopup<T>(cfg: {
  search: (q: string) => Promise<T[]>;
  getAnchor: () => HTMLElement | undefined;
  getPopup: () => HTMLElement | undefined;
  /** Called after each successful results fetch (e.g. reset keyboard focus). */
  onResults?: () => void;
  /** When false, a dismiss (Escape / click-outside) only hides the popup and
   *  keeps the typed query (multi mode, whose input lives in the row). Default
   *  true clears it (single mode, whose input lives inside the popup). */
  clearOnDismiss?: boolean;
  /** Restore focus to anchor on Escape. Default true. */
  restoreFocusOnEscape?: boolean;
}) {
  const [open, setOpen] = createSignal(false);
  const [query, setQuery] = createSignal("");
  const [debouncedQuery, setDebouncedQuery] = createSignal("");
  const [results, setResults] = createSignal<T[]>([]);
  const [loading, setLoading] = createSignal(false);
  const [retrying, setRetrying] = createSignal(false);
  const [creating, setCreating] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);
  const [searchError, setSearchError] = createSignal<unknown>(null);

  let debounceTimer: ReturnType<typeof setTimeout> | undefined;
  let activeFetchToken = 0;

  const hasSearchError = () => searchError() !== null && searchError() !== undefined;

  const runSearch = (q: string, isRetry: boolean) => {
    const token = ++activeFetchToken;
    setLoading(true);
    setRetrying(isRetry);
    setError(null);
    if (!isRetry) setSearchError(null);
    cfg
      .search(q)
      .then((rows) => {
        if (token !== activeFetchToken) return;
        setSearchError(null);
        setResults(rows ?? []);
        cfg.onResults?.();
      })
      .catch((e) => {
        if (token !== activeFetchToken) return;
        setSearchError(e);
        setError(formatLoadError(e));
        setResults([]);
      })
      .finally(() => {
        if (token !== activeFetchToken) return;
        setLoading(false);
        setRetrying(false);
      });
  };

  const retry = () => {
    if (!open() || loading()) return;
    runSearch(query().trim(), true);
  };

  createEffect(() => {
    const q = query();
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => setDebouncedQuery(q), SEARCH_DEBOUNCE_MS);
    onCleanup(() => {
      if (debounceTimer) clearTimeout(debounceTimer);
    });
  });

  createEffect(() => {
    if (!open()) return;
    const q = debouncedQuery().trim();
    runSearch(q, false);
  });

  createEffect(() => {
    if (!open() || typeof window === "undefined") return;
    const handleReconnect = () => {
      if (!open() || !hasSearchError() || untrack(loading)) return;
      retry();
    };
    const handleVisibility = () => {
      if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
      handleReconnect();
    };
    window.addEventListener("online", handleReconnect);
    window.addEventListener("focus", handleReconnect);
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", handleVisibility);
    }
    onCleanup(() => {
      window.removeEventListener("online", handleReconnect);
      window.removeEventListener("focus", handleReconnect);
      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", handleVisibility);
      }
    });
  });

  const close = () => {
    setOpen(false);
    setQuery("");
    setDebouncedQuery("");
    setResults([]);
    setError(null);
    setSearchError(null);
    setRetrying(false);
  };

  const dismiss = () => {
    if (cfg.clearOnDismiss === false) setOpen(false);
    else close();
  };

  const layer = createPopupLayer({
    open,
    onOpenChange: (next) => {
      if (next) setOpen(true);
      else dismiss();
    },
    getAnchor: cfg.getAnchor,
    getPopup: cfg.getPopup,
    minWidth: POPUP_MIN_WIDTH,
    maxHeight: POPUP_MAX_HEIGHT,
    restoreFocusOnEscape: cfg.restoreFocusOnEscape,
  });

  const trimmedQuery = () => query().trim();

  return {
    open,
    setOpen,
    query,
    setQuery,
    debouncedQuery,
    results,
    loading,
    retrying,
    creating,
    setCreating,
    error,
    setError,
    searchError,
    hasSearchError,
    retry,
    popupStyle: layer.style,
    updatePosition: layer.updatePosition,
    mount: layer.mount,
    bindPopup: layer.bindPopup,
    stateAttr: layer.stateAttr,
    close,
    trimmedQuery,
  };
}
