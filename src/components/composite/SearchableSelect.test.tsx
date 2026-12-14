import { fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { describe, expect, it, vi } from "vitest";
import { checkPattern } from "../../test/check-pattern";
import SearchableSelect, { type SearchableOption } from "./SearchableSelect";

const OPTIONS: SearchableOption[] = [
  { value: "1", label: "First Option" },
  { value: "2", label: "Second Option" },
  { value: "3", label: "Third Option" },
];

describe("SearchableSelect", () => {
  it("passes checkPattern, filters, selects via keyboard, and closes on Escape", async () => {
    const onChange = vi.fn();
    const { container, getByTestId } = render(() => (
      <SearchableSelect
        value="1"
        options={OPTIONS}
        onChange={onChange}
        triggerTestId="ss-trigger"
      />
    ));

    const trigger = getByTestId("ss-trigger");
    expect(trigger.getAttribute("data-state")).toBe("closed");

    fireEvent.click(trigger);
    const input = await waitFor(() => screen.getByRole("combobox"));
    expect(trigger.getAttribute("data-state")).toBe("open");

    await checkPattern(container, "combobox");

    fireEvent.keyDown(input, { key: "End" });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onChange).toHaveBeenCalledWith(OPTIONS[2]);

    await waitFor(() => expect(screen.queryByRole("combobox")).toBeNull());

    fireEvent.click(trigger);
    await waitFor(() => screen.getByRole("combobox"));
    fireEvent.keyDown(document, { key: "Escape" });
    await waitFor(() => {
      expect(screen.queryByRole("combobox")).toBeNull();
      expect(document.activeElement).toBe(trigger);
    });
  });

  it("preserves option text color classes across highlight changes", async () => {
    const { getByTestId } = render(() => (
      <SearchableSelect
        value="1"
        options={OPTIONS}
        onChange={vi.fn()}
        triggerTestId="ss-trigger"
      />
    ));

    fireEvent.click(getByTestId("ss-trigger"));
    const options = await waitFor(() => screen.getAllByRole("option"));

    expect(options[0].classList.contains("text-[var(--ks-accent,#fbbf24)]")).toBe(true);
    expect(options[1].classList.contains("text-[var(--ks-fg,#ffffff)]")).toBe(true);

    // Highlight option 1, then move highlight to option 2 and option 0.
    fireEvent.mouseEnter(options[1]);
    expect(options[1].classList.contains("text-[var(--ks-fg,#ffffff)]")).toBe(true);

    fireEvent.mouseEnter(options[2]);
    expect(options[1].classList.contains("text-[var(--ks-fg,#ffffff)]")).toBe(true);
    expect(options[2].classList.contains("text-[var(--ks-fg,#ffffff)]")).toBe(true);

    fireEvent.mouseEnter(options[0]);
    expect(options[0].classList.contains("text-[var(--ks-accent,#fbbf24)]")).toBe(true);
  });
});
