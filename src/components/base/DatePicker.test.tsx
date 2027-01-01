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
  const STABLE_YEAR = new Date().getFullYear();
  const JUNE_15 = `${STABLE_YEAR}-06-15`;
  const JUNE_20 = `${STABLE_YEAR}-06-20`;
  const withStableClock = async <T,>(run: () => T | Promise<T>): Promise<T> => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(`${STABLE_YEAR}-03-01T08:00:00`));
    try { return await run(); } finally { vi.useRealTimers(); }
  };

  it("renders trigger with placeholder when no value is selected", () => {
    render(() => <DatePicker value={null} onChange={() => {}} />);
    expect(screen.getByText("Pick date")).toBeTruthy();
  });

  it("renders trigger with the selected date", async () => {
    // Pin date away from June 15 so formatDateDisplay always renders "Jun 15"
    await withStableClock(() => {
      render(() => <DatePicker value={JUNE_15} onChange={() => {}} />);
      expect(screen.getByText("Jun 15")).toBeTruthy();
    });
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
    await withStableClock(async () => {
      const onChange = vi.fn();
      render(() => <DatePicker value={JUNE_15} onChange={onChange} />);
      // Open the popover
      await fireEvent.click(screen.getByText("Jun 15"));
      // Find and click a day (20 is visible in the June grid)
      const day20 = screen.getByText("20", { exact: true });
      await fireEvent.click(day20);
      expect(onChange).toHaveBeenCalledOnce();
      expect(onChange).toHaveBeenCalledWith(JUNE_20);
    });
  });

  it("labels the trigger and calendar navigation", async () => {
    render(() => <DatePicker ariaLabel="Paid date" value={JUNE_15} onChange={() => {}} />);
    await fireEvent.click(screen.getByRole("button", { name: "Paid date" }));
    expect(screen.getByRole("button", { name: /Previous month from/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Next month from/ })).toBeTruthy();
  });
  it("keeps the trigger and clear action keyboard reachable", async () => {
    await withStableClock(() => {
      render(() => <DatePicker value={JUNE_15} onChange={() => {}} />);
      const trigger = screen.getByText("Jun 15").closest("button")!;
      expect(trigger.tabIndex).toBe(0);
      expect(trigger.getAttribute("aria-haspopup")).toBe("dialog");
      const clear = screen.getByRole("button", { name: "Clear date" });
      expect(clear.tabIndex).toBe(0);
    });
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
    await withStableClock(async () => {
      const onChange = vi.fn();
      render(() => <DatePicker value={JUNE_15} onChange={onChange} />);
      const trigger = screen.getByText("Jun 15").closest("button")!;
      await fireEvent.click(trigger);
      expect(screen.getByTestId("datepicker-popover")).toBeTruthy();

      const day20 = screen.getByText("20", { exact: true });
      await fireEvent.click(day20);

      expect(onChange).toHaveBeenCalledWith(JUNE_20);
      expect(screen.queryByTestId("datepicker-popover")).toBeNull();
      expect(document.activeElement).toBe(trigger);
    });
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

  describe("timeZone opt-in", () => {
    // 2026-12-13 01:30 AM Asia/Manila == 2026-12-12 17:30 UTC
    const EARLY_MANILA = new Date("2026-12-12T17:30:00.000Z");

    it("uses the requested timeZone for trigger labels, quick options, today highlight, and typed input", async () => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(EARLY_MANILA);
      try {
        const onChange = vi.fn();
        render(() => (
          <DatePicker
            value="2026-12-13"
            onChange={onChange}
            timeZone="Asia/Manila"
          />
        ));

        // 2026-12-13 is Today in Asia/Manila even when process TZ is UTC
        const trigger = screen.getByText("Today");
        expect(trigger).toBeTruthy();

        await fireEvent.click(trigger);

        // Calendar grid highlights day 13 as today (not day 12) when another date is selected
        const otherView = render(() => (
          <DatePicker value="2026-12-10" onChange={() => {}} timeZone="Asia/Manila" />
        ));
        await fireEvent.click(screen.getByText("Dec 10"));
        const popovers = screen.getAllByTestId("datepicker-popover");
        const todayCell = popovers[popovers.length - 1]!.querySelector(".ksui-datepicker-cell-today");
        expect(todayCell?.textContent?.trim()).toBe("13");
        otherView.unmount();

        // Quick options emit Asia/Manila dates
        const quickBtn = (name: string) =>
          [...screen.getByTestId("datepicker-popover").querySelectorAll<HTMLButtonElement>(".ksui-datepicker-quick-btn")].find(
            (b) => b.textContent?.trim() === name,
          )!;

        await fireEvent.click(quickBtn("Yesterday"));
        expect(onChange).toHaveBeenLastCalledWith("2026-12-12");

        await fireEvent.click(trigger);
        await fireEvent.click(quickBtn("Today"));
        expect(onChange).toHaveBeenLastCalledWith("2026-12-13");

        await fireEvent.click(trigger);
        await fireEvent.click(quickBtn("Last week"));
        expect(onChange).toHaveBeenLastCalledWith("2026-12-06");

        await fireEvent.click(trigger);
        await fireEvent.click(quickBtn("Last month"));
        expect(onChange).toHaveBeenLastCalledWith("2026-11-13");

        // Typed natural-language "today" resolves in Asia/Manila
        await fireEvent.click(trigger);
        const input = screen
          .getByTestId("datepicker-popover")
          .querySelector<HTMLInputElement>("input.ksui-datepicker-input")!;
        await fireEvent.input(input, { target: { value: "today" } });
        await fireEvent.keyDown(input, { key: "Enter" });
        expect(onChange).toHaveBeenLastCalledWith("2026-12-13");
      } finally {
        vi.useRealTimers();
      }
    });

    it("opens the default calendar month in the requested timeZone across month boundaries", async () => {
      // 2026-12-01 01:30 AM Asia/Manila == 2026-11-30 17:30 UTC
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date("2026-11-30T17:30:00.000Z"));
      try {
        render(() => (
          <DatePicker value={null} onChange={() => {}} timeZone="Asia/Manila" />
        ));
        await fireEvent.click(screen.getByText("Pick date"));
        expect(screen.getByText("December 2026")).toBeTruthy();
      } finally {
        vi.useRealTimers();
      }
    });
  });

  describe("backdrop and trigger wrapping", () => {
    it("renders a dimmed backdrop when open and closes only the picker on backdrop click", async () => {
      const parentClick = vi.fn();
      render(() => (
        <div onClick={parentClick}>
          <DatePicker value={null} onChange={() => {}} />
        </div>
      ));

      expect(screen.queryByTestId("datepicker-backdrop")).toBeNull();
      await fireEvent.click(screen.getByText("Pick date"));
      const backdrop = screen.getByTestId("datepicker-backdrop");
      expect(backdrop).toBeTruthy();
      expect(screen.getByTestId("datepicker-popover")).toBeTruthy();
      parentClick.mockClear();

      await fireEvent.click(backdrop);
      expect(screen.queryByTestId("datepicker-popover")).toBeNull();
      expect(screen.queryByTestId("datepicker-backdrop")).toBeNull();
      expect(parentClick).not.toHaveBeenCalled();
    });

    it("prevents the trigger label from wrapping and uses --ks-overlay for the backdrop", async () => {
      vi.resetModules();
      document.getElementById("ksui-datepicker-style")?.remove();
      const { default: FreshDatePicker } = await import("./DatePicker");
      render(() => <FreshDatePicker value={null} onChange={() => {}} />);
      const style = document.getElementById("ksui-datepicker-style")?.textContent ?? "";
      expect(style).toMatch(/\.ksui-datepicker-trigger\{[^}]*white-space:nowrap/);
      expect(style).toMatch(/\.ksui-datepicker-backdrop\{[^}]*var\(--ks-overlay/);
    });
  });
});
