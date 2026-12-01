import { fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { describe, expect, it, vi } from "vitest";
import Store from "../../icons/store";
import { checkPattern } from "../../test/check-pattern";
import ComboBox from "./ComboBox";

interface Item {
  id: number;
  name: string;
}

const ITEMS: Item[] = [
  { id: 1, name: "Alpha" },
  { id: 2, name: "Beta" },
  { id: 3, name: "Gamma" },
];

describe("ComboBox (single mode)", () => {
  it("passes checkPattern, supports keyboard selection, and has no nested buttons", async () => {
    const onChange = vi.fn();
    const { container, getByTestId } = render(() => {
      const [selected, setSelected] = createSignal<Item | null>(ITEMS[0]!);
      return (
        <ComboBox<Item>
          selected={selected()}
          onChange={(next) => {
            setSelected(next);
            onChange(next);
          }}
          search={async () => ITEMS}
          idOf={(i) => i.id}
          labelOf={(i) => i.name}
          icon={Store}
          noun="client"
          testIdPrefix="single-cb"
        />
      );
    });

    const trigger = getByTestId("single-cb-trigger");
    expect(trigger.getAttribute("data-state")).toBe("closed");

    // Clear button must be a sibling, not nested inside trigger
    const clearBtn = getByTestId("single-cb-clear");
    expect(trigger.contains(clearBtn)).toBe(false);

    fireEvent.click(trigger);
    await waitFor(() => {
      expect(screen.getByTestId("single-cb-popup")).toBeTruthy();
      expect(screen.getByTestId("single-cb-result-2")).toBeTruthy();
    });

    expect(trigger.getAttribute("data-state")).toBe("open");
    expect(screen.getByTestId("single-cb-popup").getAttribute("data-state")).toBe("open");

    await checkPattern(container, "combobox");

    const input = screen.getByTestId("single-cb-input");
    fireEvent.keyDown(input, { key: "ArrowDown" });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(onChange).toHaveBeenCalledWith(ITEMS[1]);
    await waitFor(() => {
      expect(document.querySelector('[data-testid="single-cb-popup"]')).toBeNull();
    });

    // Clear button resets selection to null
    fireEvent.click(getByTestId("single-cb-clear"));
    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  it("closes on Escape and restores focus to trigger", async () => {
    const { getByTestId } = render(() => (
      <ComboBox<Item>
        selected={null}
        onChange={() => {}}
        search={async () => ITEMS}
        idOf={(i) => i.id}
        labelOf={(i) => i.name}
        icon={Store}
        noun="client"
        testIdPrefix="esc-cb"
      />
    ));

    const trigger = getByTestId("esc-cb-trigger");
    fireEvent.click(trigger);
    await waitFor(() => expect(screen.getByTestId("esc-cb-popup")).toBeTruthy());

    fireEvent.keyDown(document, { key: "Escape" });
    await waitFor(() => {
      expect(document.querySelector('[data-testid="esc-cb-popup"]')).toBeNull();
      expect(document.activeElement).toBe(trigger);
    });
  });

  it("creates and selects a new item via Enter when onCreate is provided", async () => {
    const created: Item = { id: 99, name: "Delta" };
    const onCreate = vi.fn(async () => created);
    const onChange = vi.fn();
    const { getByTestId } = render(() => (
      <ComboBox<Item>
        selected={null}
        onChange={onChange}
        search={async (q) => ITEMS.filter((i) => i.name.toLowerCase().includes(q.toLowerCase()))}
        onCreate={onCreate}
        idOf={(i) => i.id}
        labelOf={(i) => i.name}
        icon={Store}
        noun="client"
        testIdPrefix="create-cb"
      />
    ));

    fireEvent.click(getByTestId("create-cb-trigger"));
    const input = await waitFor(() => screen.getByTestId("create-cb-input"));
    fireEvent.input(input, { target: { value: "Delta" } });

    await waitFor(() => {
      expect(screen.queryByTestId("create-cb-result-1")).toBeNull();
      expect(screen.getByTestId("create-cb-create")).toBeTruthy();
    });
    fireEvent.keyDown(input, { key: "Enter" });

    await waitFor(() => {
      expect(onCreate).toHaveBeenCalledWith("Delta");
      expect(onChange).toHaveBeenCalledWith(created);
    });
  });
});

describe("ComboBox (multi mode)", () => {
  it("passes checkPattern, adds via keyboard, respects lockedIds, and supports primaryStar", async () => {
    const { container, getByTestId } = render(() => {
      const [value, setValue] = createSignal<Item[]>([ITEMS[0]!]);
      return (
        <ComboBox<Item>
          multiple
          value={value()}
          onChange={setValue}
          lockedIds={[1]}
          primaryStar
          search={async () => ITEMS}
          idOf={(i) => i.id}
          labelOf={(i) => i.name}
          icon={Store}
          noun="client"
          testIdPrefix="multi-cb"
        />
      );
    });

    fireEvent.click(getByTestId("multi-cb-control"));
    await waitFor(() => {
      expect(screen.getByTestId("multi-cb-popup")).toBeTruthy();
      expect(screen.getByTestId("multi-cb-result-2")).toBeTruthy();
      expect(screen.getByTestId("multi-cb-result-3")).toBeTruthy();
    });

    await checkPattern(container, "combobox");

    const input = getByTestId("multi-cb-input");
    fireEvent.keyDown(input, { key: "End" });
    fireEvent.keyDown(input, { key: "Enter" });

    await waitFor(() => expect(getByTestId("multi-cb-chip-3")).toBeTruthy());

    // Backspace removes the unlocked last chip (id 3), then stops at locked id 1
    fireEvent.keyDown(input, { key: "Backspace" });
    await waitFor(() => {
      expect(document.querySelector('[data-testid="multi-cb-chip-3"]')).toBeNull();
    });
    fireEvent.keyDown(input, { key: "Backspace" });
    expect(getByTestId("multi-cb-chip-1")).toBeTruthy();
  });
});
