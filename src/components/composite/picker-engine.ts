// Shared popup engine for ComboBox: debounced search, stale-response guard,
// and popup lifecycle delegated to createPopupLayer.

import { createEffect, createSignal, onCleanup } from "solid-js";
import { createPopupLayer } from "../../behaviors/popup-layer";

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
  const [creating, setCreating] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);

  let debounceTimer: ReturnType<typeof setTimeout> | undefined;
  let activeFetchToken = 0;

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
    const token = ++activeFetchToken;
    setLoading(true);
    setError(null);
    cfg
      .search(q)
      .then((rows) => {
        if (token !== activeFetchToken) return;
        setResults(rows ?? []);
        cfg.onResults?.();
      })
      .catch((e) => {
        if (token !== activeFetchToken) return;
        setError(e instanceof Error ? e.message : "Failed to load");
        setResults([]);
      })
      .finally(() => {
        if (token !== activeFetchToken) return;
        setLoading(false);
      });
  });

  const close = () => {
    setOpen(false);
    setQuery("");
    setDebouncedQuery("");
    setResults([]);
    setError(null);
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
    creating,
    setCreating,
    error,
    setError,
    popupStyle: layer.style,
    updatePosition: layer.updatePosition,
    mount: layer.mount,
    bindPopup: layer.bindPopup,
    stateAttr: layer.stateAttr,
    close,
    trimmedQuery,
  };
}
