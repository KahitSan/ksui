import { afterEach, describe, expect, it, vi } from "vitest";
import {
  formatDateDisplay,
  formatDateEditable,
  parseDateInput,
} from "./parse-date";

// 2026-12-13 01:30 AM Asia/Manila == 2026-12-12 17:30 UTC (calendar dates differ).
const EARLY_MANILA_INSTANT = new Date("2026-12-12T17:30:00.000Z");

describe("parse-date opt-in timeZone", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("resolves relative keywords in the requested timeZone regardless of process TZ", () => {
    const opts = { timeZone: "Asia/Manila" };
    expect(parseDateInput("today", EARLY_MANILA_INSTANT, opts)?.date).toBe("2026-12-13");
    expect(parseDateInput("yesterday", EARLY_MANILA_INSTANT, opts)?.date).toBe("2026-12-12");
    expect(parseDateInput("tomorrow", EARLY_MANILA_INSTANT, opts)?.date).toBe("2026-12-14");
    expect(parseDateInput("last week", EARLY_MANILA_INSTANT, opts)?.date).toBe("2026-12-06");
    expect(parseDateInput("next week", EARLY_MANILA_INSTANT, opts)?.date).toBe("2026-12-20");
    expect(parseDateInput("last month", EARLY_MANILA_INSTANT, opts)?.date).toBe("2026-11-13");
    // Dec 13, 2026 is Sunday in Manila -> next Friday is Dec 18, 2026
    expect(parseDateInput("next friday", EARLY_MANILA_INSTANT, opts)?.date).toBe("2026-12-18");
    expect(parseDateInput("friday", EARLY_MANILA_INSTANT, opts)?.date).toBe("2026-12-18");
  });

  it("uses the requested timeZone year across New Year midnight boundaries", () => {
    // 2027-01-01 01:30 AM Asia/Manila == 2026-12-31 17:30 UTC
    const newYearManila = new Date("2026-12-31T17:30:00.000Z");
    const opts = { timeZone: "Asia/Manila" };
    expect(parseDateInput("dec 3", newYearManila, opts)?.date).toBe("2027-12-03");
    expect(parseDateInput("3 dec", newYearManila, opts)?.date).toBe("2027-12-03");
    expect(parseDateInput("12/3", newYearManila, opts)?.date).toBe("2027-12-03");
  });

  it("formats Today/Yesterday/Tomorrow and current year in the requested timeZone", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(EARLY_MANILA_INSTANT);

    const opts = { timeZone: "Asia/Manila" };
    expect(formatDateDisplay("2026-12-13", opts)).toBe("Today");
    expect(formatDateDisplay("2026-12-12", opts)).toBe("Yesterday");
    expect(formatDateDisplay("2026-12-14", opts)).toBe("Tomorrow");
    expect(formatDateDisplay("2026-06-15", opts)).toBe("Jun 15");
    expect(formatDateEditable("2026-12-13")).toBe("Dec 13, 2026");

    // New Year boundary: 2027-01-01 01:30 Manila -> 2027-06-15 is current year in Manila
    vi.setSystemTime(new Date("2026-12-31T17:30:00.000Z"));
    expect(formatDateDisplay("2027-06-15", opts)).toBe("Jun 15");
    expect(formatDateDisplay("2026-12-31", opts)).toBe("Yesterday");
  });

  it("preserves browser-local behavior when timeZone is omitted", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(EARLY_MANILA_INSTANT);

    const localToday = `${EARLY_MANILA_INSTANT.getFullYear()}-${String(
      EARLY_MANILA_INSTANT.getMonth() + 1,
    ).padStart(2, "0")}-${String(EARLY_MANILA_INSTANT.getDate()).padStart(2, "0")}`;
    expect(parseDateInput("today", EARLY_MANILA_INSTANT)?.date).toBe(localToday);
    expect(formatDateDisplay(localToday)).toBe("Today");
  });
});
