import { onCleanup } from "solid-js";

export interface TypeaheadOptions {
  getLabels: () => readonly string[];
  getStartIndex?: () => number;
  isDisabled?: (index: number) => boolean;
  onMatch: (index: number) => void;
  timeoutMs?: number;
}

/**
 * Character-buffer typeahead for menus and non-input listboxes.
 * Ignores IME composition and modifier shortcuts.
 */
export function createTypeahead(options: TypeaheadOptions) {
  let buffer = "";
  let timer: ReturnType<typeof setTimeout> | undefined;

  const reset = () => {
    buffer = "";
    if (timer) {
      clearTimeout(timer);
      timer = undefined;
    }
  };

  onCleanup(reset);

  const onKeyDown = (e: KeyboardEvent): boolean => {
    if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return false;
    if (e.key.length !== 1 || (e.key === " " && buffer.length === 0)) return false;

    const labels = options.getLabels();
    if (labels.length === 0) return false;

    buffer += e.key.toLowerCase();
    if (timer) clearTimeout(timer);
    timer = setTimeout(reset, options.timeoutMs ?? 500);

    const start = Math.max(0, options.getStartIndex?.() ?? 0);
    for (let offset = 0; offset < labels.length; offset++) {
      const idx = (start + offset) % labels.length;
      if (options.isDisabled?.(idx)) continue;
      if (labels[idx]?.trim().toLowerCase().startsWith(buffer)) {
        options.onMatch(idx);
        return true;
      }
    }
    return false;
  };

  return { onKeyDown, reset };
}
