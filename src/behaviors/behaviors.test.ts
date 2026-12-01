import { createRoot, createSignal } from "solid-js";
import { describe, expect, it, vi } from "vitest";
import { createListboxNav, createRovingFocus, createTypeahead } from "./index";

function keyEvent(key: string, init: KeyboardEventInit = {}) {
  return new KeyboardEvent("keydown", { key, cancelable: true, ...init });
}

describe("createListboxNav", () => {
  it("moves through enabled items with ArrowDown, ArrowUp, Home, End and selects on Enter", () => {
    const onSelect = vi.fn();
    createRoot((dispose) => {
      const [items] = createSignal([
        { id: "a", disabled: false },
        { id: "b", disabled: true },
        { id: "c", disabled: false },
        { id: "d", disabled: false },
      ]);
      const nav = createListboxNav({
        items,
        idPrefix: "cb",
        isDisabled: (i) => i.disabled,
        onSelect,
      });

      expect(nav.activeIndex()).toBe(0);
      expect(nav.activeDescendantId()).toBe("cb-opt-0");

      // Skips disabled index 1 -> lands on 2
      expect(nav.onKeyDown(keyEvent("ArrowDown"))).toBe(true);
      expect(nav.activeIndex()).toBe(2);

      // End -> index 3
      expect(nav.onKeyDown(keyEvent("End"))).toBe(true);
      expect(nav.activeIndex()).toBe(3);

      // Wraps from 3 -> 0
      expect(nav.onKeyDown(keyEvent("ArrowDown"))).toBe(true);
      expect(nav.activeIndex()).toBe(0);

      // ArrowUp wraps 0 -> 3
      expect(nav.onKeyDown(keyEvent("ArrowUp"))).toBe(true);
      expect(nav.activeIndex()).toBe(3);

      // Home -> 0
      expect(nav.onKeyDown(keyEvent("Home"))).toBe(true);
      expect(nav.activeIndex()).toBe(0);

      // Enter selects active item
      expect(nav.onKeyDown(keyEvent("Enter"))).toBe(true);
      expect(onSelect).toHaveBeenCalledWith({ id: "a", disabled: false });

      dispose();
    });
  });

  it("clamps activeIndex when items shrink or empty", () => {
    createRoot((dispose) => {
      const [items, setItems] = createSignal(["a", "b", "c"]);
      const nav = createListboxNav({
        items,
        idPrefix: "lb",
        onSelect: () => {},
      });
      nav.setActiveIndex(2);
      expect(nav.activeIndex()).toBe(2);

      setItems(["a"]);
      expect(nav.activeIndex()).toBe(0);

      setItems([]);
      expect(nav.activeIndex()).toBe(-1);
      expect(nav.activeDescendantId()).toBeUndefined();
      dispose();
    });
  });
});

describe("createTypeahead", () => {
  it("matches prefixes across rapid keystrokes and ignores modifiers", () => {
    const matched: number[] = [];
    createRoot((dispose) => {
      const ta = createTypeahead({
        getLabels: () => ["Apple", "Apricot", "Banana"],
        onMatch: (i) => matched.push(i),
      });

      expect(ta.onKeyDown(keyEvent("a", { ctrlKey: true }))).toBe(false);
      expect(ta.onKeyDown(keyEvent("a"))).toBe(true);
      expect(ta.onKeyDown(keyEvent("p"))).toBe(true);
      expect(ta.onKeyDown(keyEvent("r"))).toBe(true);
      expect(matched).toEqual([0, 0, 1]);
      dispose();
    });
  });
});

describe("createRovingFocus", () => {
  it("maintains one tab stop and moves with arrows, Home, and End", () => {
    createRoot((dispose) => {
      const [active, setActive] = createSignal(0);
      const rf = createRovingFocus({
        count: () => 3,
        activeIndex: active,
        onActiveChange: setActive,
        orientation: "horizontal",
        isDisabled: (i) => i === 1,
      });

      expect([rf.tabIndexFor(0), rf.tabIndexFor(1), rf.tabIndexFor(2)]).toEqual([0, -1, -1]);
      expect(rf.onKeyDown(keyEvent("ArrowRight"))).toBe(true);
      expect(active()).toBe(2);
      expect([rf.tabIndexFor(0), rf.tabIndexFor(1), rf.tabIndexFor(2)]).toEqual([-1, -1, 0]);
      expect(rf.onKeyDown(keyEvent("Home"))).toBe(true);
      expect(active()).toBe(0);
      expect(rf.onKeyDown(keyEvent("End"))).toBe(true);
      expect(active()).toBe(2);
      dispose();
    });
  });
});
