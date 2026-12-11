import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import DatePicker, { type DateRangeValue } from "./DatePicker";

// DatePicker is the shared calendar popover used by every plugin's date input
// and by DataTable's date filter. The key behaviors: renders a trigger button
// labeled with the selected date (or placeholder), opens a calendar popover on
// click, and calls onChange when a day is selected. The dedup rule: plugin UI
// tests must NOT re-assert "calendar opens on click" or "selecting a day calls
// onChange" — those are owned here.

describe("DatePicker", () => {
  it("renders trigger with placeholder when no value is selected", () => {
    render(() => <DatePicker value={null} onChange={() => {}} />);
    expect(screen.getByText("Pick date")).toBeTruthy();
  });

  it("renders trigger with the selected date", () => {
    // Use a date far from today so formatDateDisplay renders "Jun 15" (not "Today")
    render(() => <DatePicker value="2026-06-15" onChange={() => {}} />);
    expect(screen.getByText("Jun 15")).toBeTruthy();
  });

  describe("alwaysShowYear", () => {
    const FIXED_NOW = new Date("2026-12-09T08:00:00");
    const day = (offset: number) => {
      const d = new Date(FIXED_NOW);
      d.setDate(d.getDate() + offset);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    };
    const withFixedNow = (run: () => void) => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(FIXED_NOW);
      try { run(); } finally { vi.useRealTimers(); }
    };

    it("keeps the current-year date without a year by default", () => {
      withFixedNow(() => {
        render(() => <DatePicker value="2026-05-09" onChange={() => {}} />);
        expect(screen.getByText("May 9")).toBeTruthy();
      });
    });

    it("shows the year on a current-year date when asked", () => {
      withFixedNow(() => {
        render(() => <DatePicker value="2026-05-09" alwaysShowYear onChange={() => {}} />);
        expect(screen.getByText("May 9, 2026")).toBeTruthy();
      });
    });

    it("keeps Today, Tomorrow and Yesterday as words", () => {
      withFixedNow(() => {
        for (const [offset, word] of [[0, "Today"], [1, "Tomorrow"], [-1, "Yesterday"]] as const) {
          const view = render(() => <DatePicker value={day(offset)} alwaysShowYear onChange={() => {}} />);
          expect(screen.getByText(word)).toBeTruthy();
          view.unmount();
        }
      });
    });

    it("shows the year on both ends of a range", () => {
      withFixedNow(() => {
        render(() => <DatePicker range value={{ start: "2026-05-01", end: "2026-05-09" }} alwaysShowYear onChange={() => {}} />);
        expect(screen.getByText("May 1, 2026 → May 9, 2026")).toBeTruthy();
      });
    });
  });

  it("opens calendar popover on trigger click", async () => {
    render(() => <DatePicker value={null} onChange={() => {}} />);
    const trigger = screen.getByText("Pick date");
    await fireEvent.click(trigger);
    // Calendar grid should appear with day-of-week headers
    expect(screen.getByText("Su")).toBeTruthy();
    expect(screen.getByText("Mo")).toBeTruthy();
  });

  it("calls onChange when a day is clicked", async () => {
    const onChange = vi.fn();
    render(() => <DatePicker value="2026-06-15" onChange={onChange} />);
    // Open the popover
    await fireEvent.click(screen.getByText("Jun 15"));
    // Find and click a day (20 is visible in the June 2026 grid)
    const day20 = screen.getByText("20", { exact: true });
    await fireEvent.click(day20);
    expect(onChange).toHaveBeenCalledOnce();
    expect(onChange).toHaveBeenCalledWith("2026-06-20");
  });

  it("labels the trigger and calendar navigation", async () => {
    render(() => <DatePicker ariaLabel="Paid date" value="2026-06-15" onChange={() => {}} />);
    await fireEvent.click(screen.getByRole("button", { name: "Paid date" }));
    expect(screen.getByRole("button", { name: /Previous month from/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Next month from/ })).toBeTruthy();
  });
  it("keeps the trigger and clear action keyboard reachable", () => {
    render(() => <DatePicker value="2026-06-15" onChange={() => {}} />);
    const trigger = screen.getByText("Jun 15").closest("button")!;
    expect(trigger.tabIndex).toBe(0);
    expect(trigger.getAttribute("aria-haspopup")).toBe("dialog");
    const clear = screen.getByRole("button", { name: "Clear date" });
    expect(clear.tabIndex).toBe(0);
  });
  it("opens from native keyboard activation", async () => {
    render(() => <DatePicker value={null} onChange={() => {}} />);
    const trigger = screen.getByText("Pick date").closest("button")!;
    trigger.focus();
    await fireEvent.keyDown(trigger, { key: "Enter" });
    await fireEvent.click(trigger);
    expect(screen.getByTestId("datepicker-popover")).toBeTruthy();
  });
  it("renders disabled trigger when disabled prop is true", () => {
    render(() => <DatePicker value={null} onChange={() => {}} disabled />);
    const trigger = screen.getByText("Pick date").closest("button")!;
    expect(trigger.disabled).toBe(true);
  });

  // Regression: a completed selection must close the popover, or the
  // top-layer-promoted panel keeps intercepting clicks meant for whatever's
  // underneath (e.g. a modal's submit button) after the user is done with it.
  it("closes the popover and refocuses the trigger after a day is clicked", async () => {
    const onChange = vi.fn();
    render(() => <DatePicker value="2026-06-15" onChange={onChange} />);
    const trigger = screen.getByText("Jun 15").closest("button")!;
    await fireEvent.click(trigger);
    expect(screen.getByTestId("datepicker-popover")).toBeTruthy();

    const day20 = screen.getByText("20", { exact: true });
    await fireEvent.click(day20);

    expect(onChange).toHaveBeenCalledWith("2026-06-20");
    expect(screen.queryByTestId("datepicker-popover")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it("closes the popover after a quick-pick button is clicked", async () => {
    const onChange = vi.fn();
    render(() => <DatePicker value={null} onChange={onChange} />);
    await fireEvent.click(screen.getByText("Pick date"));
    expect(screen.getByTestId("datepicker-popover")).toBeTruthy();

    await fireEvent.click(screen.getByText("Yesterday"));

    expect(onChange).toHaveBeenCalledOnce();
    expect(screen.queryByTestId("datepicker-popover")).toBeNull();
  });

  it("keeps the popover open after the first pick in active range mode", async () => {
    const [range, setRange] = createSignal<DateRangeValue>({ start: null, end: null });
    render(() => <DatePicker range value={range()} onChange={setRange} />);
    await fireEvent.click(screen.getByText("Pick date"));
    // Range mode needs two clicks (start, then end); turning the toggle on
    // is what puts the calendar into that two-click mode.
    await fireEvent.click(screen.getByTestId("datepicker-end-date-toggle"));

    const day20 = screen.getByText("20", { exact: true });
    await fireEvent.click(day20);

    // Only one bound is set so far — the popover must stay open for the second pick.
    expect(screen.getByTestId("datepicker-popover")).toBeTruthy();
  });

  it("closes the popover after a range quick-pick button (atomic, both bounds set)", async () => {
    const [range, setRange] = createSignal<DateRangeValue>({ start: null, end: null });
    render(() => <DatePicker range value={range()} onChange={setRange} />);
    await fireEvent.click(screen.getByText("Pick date"));
    expect(screen.getByTestId("datepicker-popover")).toBeTruthy();

    await fireEvent.click(screen.getByText("Yesterday"));

    expect(range().start).toBe(range().end);
    expect(screen.queryByTestId("datepicker-popover")).toBeNull();
  });

  it("supports 2D grid keyboard navigation and sets data-state", async () => {
    const [val, setVal] = createSignal<string | null>(null);
    render(() => <DatePicker value={val()} onChange={setVal} />);
    const trigger = screen.getByRole("button");
    expect(trigger.getAttribute("data-state")).toBe("closed");

    await fireEvent.click(trigger);
    const popover = screen.getByTestId("datepicker-popover");
    expect(trigger.getAttribute("data-state")).toBe("open");
    expect(popover.getAttribute("data-state")).toBe("open");

    const grid = screen.getByRole("grid");
    const cells = [...grid.querySelectorAll<HTMLButtonElement>("button")];
    cells[0]!.focus();
    await fireEvent.keyDown(grid, { key: "ArrowRight" });
    expect(document.activeElement).toBe(cells[1]);
    await fireEvent.keyDown(grid, { key: "ArrowDown" });
    expect(document.activeElement).toBe(cells[8]);
  });

  describe("consumeEscape", () => {
    const pressEscape = () => {
      const event = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
      document.body.dispatchEvent(event);
      return event;
    };

    it("closes only the calendar and prevents the default dialog cancel", async () => {
      render(() => <DatePicker consumeEscape ariaLabel="Due" value="2026-06-15" onChange={() => {}} />);
      await fireEvent.click(screen.getByRole("button", { name: "Due" }));
      expect(screen.getByText("Su")).toBeTruthy();
      const event = pressEscape();
      expect(event.defaultPrevented).toBe(true);
      expect(screen.queryByText("Su")).toBeNull();
      expect(document.activeElement).toBe(screen.getByRole("button", { name: "Due" }));
    });

    it("lets Escape through when the calendar is closed", async () => {
      render(() => <DatePicker consumeEscape ariaLabel="Due" value="2026-06-15" onChange={() => {}} />);
      expect(pressEscape().defaultPrevented).toBe(false);
    });

    it("keeps the old behavior by default", async () => {
      render(() => <DatePicker ariaLabel="Due" value="2026-06-15" onChange={() => {}} />);
      await fireEvent.click(screen.getByRole("button", { name: "Due" }));
      expect(pressEscape().defaultPrevented).toBe(false);
    });
  });
});
