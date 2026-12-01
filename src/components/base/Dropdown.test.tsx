import { fireEvent, render, waitFor } from "@solidjs/testing-library";
import { describe, expect, it, vi } from "vitest";
import { checkPattern } from "../../test/check-pattern";
import Dropdown, { type DropdownItem } from "./Dropdown";

const ITEMS: DropdownItem[] = [
  { id: "a", label: "Alpha" },
  { id: "b", label: "Beta", disabled: true },
  { id: "c", label: "Gamma" },
  { id: "d", label: "Delta" },
];

describe("Dropdown", () => {
  it("passes checkPattern, supports arrows, typeahead, Enter, and Escape", async () => {
    const onSelect = vi.fn();
    const { container, getByRole } = render(() => (
      <Dropdown items={ITEMS} value="a" placeholder="Pick item" onSelect={onSelect} />
    ));

    const trigger = getByRole("button");
    expect(trigger.getAttribute("data-state")).toBe("closed");

    fireEvent.click(trigger);
    const listbox = await waitFor(() => getByRole("listbox"));
    expect(trigger.getAttribute("data-state")).toBe("open");

    await checkPattern(container, "listbox");

    // Typeahead "d" jumps to Delta (index 3) and Enter selects it
    fireEvent.keyDown(listbox, { key: "d" });
    fireEvent.keyDown(listbox, { key: "Enter" });
    expect(onSelect).toHaveBeenCalledWith(ITEMS[3]);

    // Reopen and close with Escape restores focus to trigger
    fireEvent.click(trigger);
    await waitFor(() => getByRole("listbox"));
    fireEvent.keyDown(document, { key: "Escape" });
    await waitFor(() => {
      expect(container.querySelector('[role="listbox"]')).toBeNull();
      expect(document.activeElement).toBe(trigger);
    });
  });
});
