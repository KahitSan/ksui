import type { Accessor } from "solid-js";

export interface RovingFocusOptions {
  count: Accessor<number>;
  activeIndex: Accessor<number>;
  onActiveChange: (index: number) => void;
  orientation?: "vertical" | "horizontal" | "both";
  loop?: boolean;
  isDisabled?: (index: number) => boolean;
}

/**
 * Single-tab-stop roving tabindex controller for menus, radio groups, and tabs.
 */
export function createRovingFocus(options: RovingFocusOptions) {
  const isDisabled = (idx: number) => options.isDisabled?.(idx) ?? false;

  const findEdge = (fromEnd: boolean): number => {
    const n = options.count();
    if (n <= 0) return -1;
    if (!fromEnd) {
      for (let i = 0; i < n; i++) if (!isDisabled(i)) return i;
      return -1;
    }
    for (let i = n - 1; i >= 0; i--) if (!isDisabled(i)) return i;
    return -1;
  };

  const step = (delta: 1 | -1) => {
    const n = options.count();
    if (n <= 0) return;
    const loop = options.loop !== false;
    let idx = options.activeIndex();
    if (idx < 0 || idx >= n) {
      const edge = findEdge(delta === -1);
      if (edge !== -1) options.onActiveChange(edge);
      return;
    }
    for (let s = 0; s < n; s++) {
      const next = idx + delta;
      if (next < 0 || next >= n) {
        if (!loop) return;
        idx = (next + n) % n;
      } else {
        idx = next;
      }
      if (!isDisabled(idx)) {
        options.onActiveChange(idx);
        return;
      }
    }
  };

  const tabIndexFor = (index: number): 0 | -1 => {
    const cur = options.activeIndex();
    if (cur >= 0 && cur < options.count() && !isDisabled(cur)) {
      return cur === index ? 0 : -1;
    }
    return findEdge(false) === index ? 0 : -1;
  };

  const onKeyDown = (e: KeyboardEvent): boolean => {
    if (e.isComposing) return false;
    const dir = options.orientation ?? "vertical";
    const forward =
      (dir !== "horizontal" && e.key === "ArrowDown") ||
      (dir !== "vertical" && e.key === "ArrowRight");
    const backward =
      (dir !== "horizontal" && e.key === "ArrowUp") ||
      (dir !== "vertical" && e.key === "ArrowLeft");

    if (forward) {
      e.preventDefault();
      step(1);
      return true;
    }
    if (backward) {
      e.preventDefault();
      step(-1);
      return true;
    }
    if (e.key === "Home") {
      const first = findEdge(false);
      if (first === -1) return false;
      e.preventDefault();
      options.onActiveChange(first);
      return true;
    }
    if (e.key === "End") {
      const last = findEdge(true);
      if (last === -1) return false;
      e.preventDefault();
      options.onActiveChange(last);
      return true;
    }
    return false;
  };

  return { tabIndexFor, onKeyDown };
}
