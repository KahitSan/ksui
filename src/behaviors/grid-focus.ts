import type { Accessor } from "solid-js";

export interface GridFocusOptions {
  count: Accessor<number>;
  columns: number;
  activeIndex: Accessor<number>;
  onActiveChange: (index: number) => void;
  /** Called when ArrowLeft/Up moves before index 0 or ArrowRight/Down moves past count - 1. */
  onBoundary?: (direction: "prev" | "next") => void;
}

/**
 * 2D grid keyboard navigation controller (ArrowLeft/Right/Up/Down, Home/End)
 * for calendar day grids and matrix pickers.
 */
export function createGridFocus(options: GridFocusOptions) {
  const clamp = (idx: number) => Math.max(0, Math.min(options.count() - 1, idx));

  const moveBy = (delta: number) => {
    const n = options.count();
    if (n <= 0) return;
    const cur = options.activeIndex();
    const base = cur < 0 || cur >= n ? 0 : cur;
    const next = base + delta;
    if (next < 0) {
      if (options.onBoundary) options.onBoundary("prev");
      else options.onActiveChange(0);
      return;
    }
    if (next >= n) {
      if (options.onBoundary) options.onBoundary("next");
      else options.onActiveChange(n - 1);
      return;
    }
    options.onActiveChange(next);
  };

  const tabIndexFor = (index: number): 0 | -1 => {
    const n = options.count();
    if (n <= 0) return -1;
    const cur = clamp(options.activeIndex() < 0 ? 0 : options.activeIndex());
    return cur === index ? 0 : -1;
  };

  const onKeyDown = (e: KeyboardEvent): boolean => {
    if (e.isComposing) return false;
    const cols = Math.max(1, options.columns);
    switch (e.key) {
      case "ArrowRight":
        e.preventDefault();
        moveBy(1);
        return true;
      case "ArrowLeft":
        e.preventDefault();
        moveBy(-1);
        return true;
      case "ArrowDown":
        e.preventDefault();
        moveBy(cols);
        return true;
      case "ArrowUp":
        e.preventDefault();
        moveBy(-cols);
        return true;
      case "Home": {
        const cur = clamp(options.activeIndex() < 0 ? 0 : options.activeIndex());
        e.preventDefault();
        options.onActiveChange(cur - (cur % cols));
        return true;
      }
      case "End": {
        const cur = clamp(options.activeIndex() < 0 ? 0 : options.activeIndex());
        const rowEnd = Math.min(options.count() - 1, cur - (cur % cols) + cols - 1);
        e.preventDefault();
        options.onActiveChange(rowEnd);
        return true;
      }
      default:
        return false;
    }
  };

  return { tabIndexFor, onKeyDown };
}
