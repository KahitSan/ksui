import { createMemo, createSignal, type Accessor } from "solid-js";

export interface ListboxNavOptions<T> {
  items: Accessor<readonly T[]>;
  idPrefix: string;
  isDisabled?: (item: T) => boolean;
  loop?: boolean;
  onSelect: (item: T) => void;
}

export interface ListboxNavHandle {
  activeIndex: Accessor<number>;
  setActiveIndex: (index: number) => void;
  activeDescendantId: Accessor<string | undefined>;
  optionId: (index: number) => string;
  isHighlighted: (index: number) => boolean;
  onKeyDown: (e: KeyboardEvent) => boolean;
  reset: () => void;
}

/**
 * Shared keyboard navigation and aria-activedescendant controller for listboxes
 * and comboboxes. Skips disabled options and clamps synchronously via createMemo.
 */
export function createListboxNav<T>(options: ListboxNavOptions<T>): ListboxNavHandle {
  const [rawIndex, setRawIndex] = createSignal(0);

  const isDisabled = (list: readonly T[], index: number) => {
    const item = list[index];
    return item === undefined || (options.isDisabled?.(item) ?? false);
  };

  const findFirstEnabled = (list: readonly T[]): number => {
    for (let i = 0; i < list.length; i++) {
      if (!isDisabled(list, i)) return i;
    }
    return -1;
  };

  const findLastEnabled = (list: readonly T[]): number => {
    for (let i = list.length - 1; i >= 0; i--) {
      if (!isDisabled(list, i)) return i;
    }
    return -1;
  };

  const activeIndex = createMemo(() => {
    const list = options.items();
    if (list.length === 0) return -1;
    const cur = rawIndex();
    if (cur >= 0 && cur < list.length && !isDisabled(list, cur)) return cur;
    return findFirstEnabled(list);
  });

  const move = (delta: 1 | -1) => {
    const list = options.items();
    const len = list.length;
    if (len === 0) return;
    const loop = options.loop !== false;
    let idx = activeIndex();
    if (idx < 0 || idx >= len) {
      setRawIndex(delta === 1 ? findFirstEnabled(list) : findLastEnabled(list));
      return;
    }
    for (let step = 0; step < len; step++) {
      const next = idx + delta;
      if (next < 0 || next >= len) {
        if (!loop) return;
        idx = (next + len) % len;
      } else {
        idx = next;
      }
      if (!isDisabled(list, idx)) {
        setRawIndex(idx);
        return;
      }
    }
  };

  const setActiveIndex = (index: number) => {
    const list = options.items();
    if (index < 0 || index >= list.length || isDisabled(list, index)) return;
    setRawIndex(index);
  };

  const reset = () => {
    setRawIndex(findFirstEnabled(options.items()));
  };

  const optionId = (index: number) => `${options.idPrefix}-opt-${index}`;

  const activeDescendantId = () => {
    const i = activeIndex();
    const list = options.items();
    return i >= 0 && i < list.length ? optionId(i) : undefined;
  };

  const isHighlighted = (index: number) => activeIndex() === index;

  const onKeyDown = (e: KeyboardEvent): boolean => {
    if (e.isComposing) return false;
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        move(1);
        return true;
      case "ArrowUp":
        e.preventDefault();
        move(-1);
        return true;
      case "Home": {
        const first = findFirstEnabled(options.items());
        if (first === -1) return false;
        e.preventDefault();
        setRawIndex(first);
        return true;
      }
      case "End": {
        const last = findLastEnabled(options.items());
        if (last === -1) return false;
        e.preventDefault();
        setRawIndex(last);
        return true;
      }
      case "Enter": {
        const list = options.items();
        const i = activeIndex();
        if (i < 0 || i >= list.length || isDisabled(list, i)) return false;
        e.preventDefault();
        options.onSelect(list[i]!);
        return true;
      }
      default:
        return false;
    }
  };

  return {
    activeIndex,
    setActiveIndex,
    activeDescendantId,
    optionId,
    isHighlighted,
    onKeyDown,
    reset,
  };
}
