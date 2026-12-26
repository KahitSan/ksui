// Source: the host's Tailwind-
// classed picker). Ported into ksui as a DOMAIN-FREE base primitive: a trigger
// button labeled with the selected date (or "Pick date"), a calendar popover
// (month grid, prev/next nav, day selection), single-date AND range mode, an
// optional natural-language text input + quick-options, an optional time field,
// and an optional time toggle. The value/onChange contract matches the host
// exactly (single `string | null`, or a `DateRangeValue { start, end }`).
//
// Like Button / Modal / DataTable, ksui ships no sidecar .css — every Tailwind
// utility the host used is reproduced here as a runtime <style> tag (a stable
// id, injected once per page) referenced with plain, unscoped `ksui-datepicker-*`
// class names. Surface / border / accent colors read from the SAME `--ksui-dt-*`
// CSS custom properties the DataTable uses (so the two share one palette and a
// retint flows to both), plus a few picker-specific `--ksui-dp-*` vars; the
// fallback after each `var(...)` is the host's exact zinc + amber value.
//
// The host's `DatePickerURLSync` child (which read `?date=` via @solidjs/router)
// is intentionally dropped: ksui depends only on solid-js and owned icon artwork, never
// the router. Callers that want URL persistence wire it from the outside.

import {
  createSignal,
  createMemo,
  createEffect,
  on,
  For,
  Show,
  onMount,
  onCleanup,
} from "solid-js";
import { Portal } from "solid-js/web";
import Calendar from "../../icons/calendar";
import ChevronLeft from "../../icons/chevron-left";
import ChevronRight from "../../icons/chevron-right";
import Clock from "../../icons/clock";
import X from "../../icons/x";
import {
  parseDateInput, formatDateDisplay,
  formatDateEditable, formatTimeDisplay,
  normalizeDate, getCalendarDate,
  todayDateStr, offsetDateStr,
  offsetMonthDateStr,
  type ParsedDate,
} from "../../utils/parse-date";
import { injectCSS } from "../../utils/inject-css";
import { createGridFocus } from "../../behaviors/grid-focus";
import { useTopLayer } from "../../utils/top-layer";
import { usePopoverMount } from "../../utils/modal-layer";
// ---------------------------------------------------------------------------
// Injected CSS
// ---------------------------------------------------------------------------
//
// Shares the DataTable's `--ksui-dt-*` palette (accent / control-bg / border /
// fg / text / muted / faint), so wrapping a date filter and a table in the same
// retint container restyles both. Picker-only tones use `--ksui-dp-*`. Fallback
// after each `var(...)` = the host DatePicker's exact Tailwind value.
//
// Every `--ksui-*` fallback below now resolves through a `--ks-*` design
// token (THEME-SPEC §1.2) rather than a bare Tailwind literal, so a themed
// host restyles the picker without any ksui code change.
//
//   --ksui-dt-control-bg   popover + trigger + input bg -> --ks-input-bg
//   --ksui-dt-border       borders / dividers -> --ks-border
//   --ksui-dt-fg           primary text -> --ks-fg
//   --ksui-dt-text         secondary text -> --ks-fg-muted
//   --ksui-dt-muted        placeholder / day-header / hint -> --ks-fg-subtle
//   --ksui-dt-faint        "to" separator -> --ks-fg-subtle
//   --ksui-dt-accent       active accent text -> --ks-accent
//   --ksui-dt-accent-border focus ring -> --ks-focus-ring (color-mix)
//   --ksui-dp-trigger-active-bg / -border / -text -> --ks-primary / --ks-accent
//   --ksui-dp-row-hover    day-cell / nav hover bg -> --ks-border
//   --ksui-dp-cell-text    in-month day text -> --ks-fg
//   --ksui-dp-cell-out     out-of-month day text -> --ks-border-strong
//   --ksui-dp-sel-bg / -range-end-bg / -range-mid-bg / -preview-bg -> --ks-primary (color-mix)
//   --ksui-dp-accent-soft  range/in-range/preview text -> --ks-accent-hover
//   --ksui-dp-input-bg     popover text-input bg -> --ks-border (color-mix)
//   --ksui-dp-input-border popover text-input border -> --ks-border-strong (color-mix)
//   --ksui-dp-toggle-off   off switch bg -> --ks-border-strong
//   --ksui-dp-toggle-on    on switch bg -> --ks-primary (color-mix)
//   --ksui-dp-danger       clear-hover / time-error text -> --ks-danger-fg
//   --ksui-dp-danger-border time-input invalid border -> --ks-danger (color-mix)
//
const STYLE_ID = "ksui-datepicker-style";

const DATEPICKER_CSS = `
.ksui-datepicker{position:relative;display:flex;align-items:center;gap:0.25rem;}
.ksui-datepicker-trigger{display:inline-flex;cursor:pointer;align-items:center;gap:0.5rem;white-space:nowrap;border-radius:0.5rem;border:1px solid var(--ksui-dt-border,var(--ks-border,rgba(39,39,42,0.5)));background:var(--ksui-dt-control-bg,var(--ks-input-bg,#18181b));padding:0.5rem 0.75rem;font-size:0.75rem;line-height:1rem;color:var(--ksui-dt-text,var(--ks-fg-muted,#a1a1aa));transition:color 0.15s ease,background-color 0.15s ease,border-color 0.15s ease;}
.ksui-datepicker-trigger:hover:not(:disabled){color:var(--ksui-dt-fg,var(--ks-fg,#ffffff));}
.ksui-datepicker-trigger:disabled{cursor:not-allowed;opacity:0.5;}
.ksui-datepicker-trigger-active{border-color:var(--ksui-dp-trigger-active-border,color-mix(in srgb, var(--ks-primary, #c9a961) 40%, transparent));background:var(--ksui-dp-trigger-active-bg,color-mix(in srgb, var(--ks-primary, #c9a961) 10%, transparent));color:var(--ksui-dp-trigger-active-text,var(--ks-accent,#fbbf24));}
.ksui-datepicker-clear-btn{border-radius:0.25rem;padding:0.25rem;color:var(--ksui-dt-muted,var(--ks-fg-subtle,#71717a));background:transparent;border:0;cursor:pointer;display:inline-flex;transition:color 0.15s ease,background-color 0.15s ease;}
.ksui-datepicker-clear-btn:hover{background:var(--ksui-dp-row-hover,var(--ks-border,rgba(39,39,42,0.5)));color:var(--ksui-dt-fg,var(--ks-fg,#ffffff));}
.ksui-datepicker-backdrop{position:fixed;inset:0;z-index:59;background:var(--ks-overlay,rgba(0,0,0,0.7));backdrop-filter:blur(2px);}
.ksui-datepicker-popover{position:fixed;z-index:60;overflow-y:auto;border-radius:0.75rem;border:1px solid var(--ksui-dt-border,var(--ks-border,rgba(39,39,42,0.5)));background:var(--ksui-dt-control-bg,var(--ks-input-bg,#18181b));box-shadow:0 25px 50px -12px rgba(0,0,0,0.5);}
.ksui-datepicker-section{padding:0.75rem;}
.ksui-datepicker-section-bordered{border-bottom:1px solid var(--ksui-dt-border,var(--ks-border,rgba(39,39,42,0.5)));padding:0.75rem;}
.ksui-datepicker-input{width:100%;border-radius:0.5rem;border:1px solid var(--ksui-dp-input-border,color-mix(in srgb, var(--ks-border-strong, #3f3f46) 50%, transparent));background:var(--ksui-dp-input-bg,var(--ks-border,rgba(39,39,42,0.5)));padding:0.5rem 0.75rem;font-size:0.875rem;line-height:1.25rem;color:var(--ksui-dt-fg,var(--ks-fg,#ffffff));outline:none;transition:border-color 0.15s ease;}
.ksui-datepicker-input::placeholder{color:var(--ksui-dt-muted,var(--ks-fg-subtle,#71717a));}
.ksui-datepicker-input:focus{border-color:var(--ksui-dt-accent-border,color-mix(in srgb, var(--ks-focus-ring, #c9a961) 50%, transparent));}
.ksui-datepicker-range-row{display:flex;align-items:center;gap:0.5rem;}
.ksui-datepicker-range-input{flex:1 1 0%;}
.ksui-datepicker-range-input-active{border-color:var(--ksui-dt-accent-border,color-mix(in srgb, var(--ks-focus-ring, #c9a961) 50%, transparent));}
.ksui-datepicker-range-sep{font-size:0.75rem;color:var(--ksui-dt-faint,var(--ks-fg-subtle,#71717a));}
.ksui-datepicker-preview{margin-top:0.5rem;display:flex;align-items:center;gap:0.5rem;font-size:0.75rem;}
.ksui-datepicker-preview-chip{border-radius:0.25rem;background:var(--ksui-dp-preview-bg,color-mix(in srgb, var(--ks-primary, #c9a961) 10%, transparent));padding:0.125rem 0.5rem;color:var(--ksui-dt-accent,var(--ks-accent,#fbbf24));}
.ksui-datepicker-preview-hint{color:var(--ksui-dt-muted,var(--ks-fg-subtle,#71717a));}
.ksui-datepicker-quick{display:flex;gap:0.375rem;border-bottom:1px solid var(--ksui-dt-border,var(--ks-border,rgba(39,39,42,0.5)));padding:0.5rem 0.75rem;}
.ksui-datepicker-quick-btn{border-radius:0.375rem;padding:0.25rem 0.5rem;font-size:0.75rem;color:var(--ksui-dt-text,var(--ks-fg-muted,#a1a1aa));background:transparent;border:0;cursor:pointer;transition:background-color 0.15s ease,color 0.15s ease;}
.ksui-datepicker-quick-btn:hover{background:var(--ksui-dp-row-hover,var(--ks-border,rgba(39,39,42,0.5)));color:var(--ksui-dt-fg,var(--ks-fg,#ffffff));}
.ksui-datepicker-quick-btn-active{background:var(--ksui-dp-range-mid-bg,color-mix(in srgb, var(--ks-primary, #c9a961) 20%, transparent));color:var(--ksui-dt-accent,var(--ks-accent,#fbbf24));}
.ksui-datepicker-quick-btn-active:hover{background:var(--ksui-dp-range-mid-bg,color-mix(in srgb, var(--ks-primary, #c9a961) 20%, transparent));color:var(--ksui-dt-accent,var(--ks-accent,#fbbf24));}
.ksui-datepicker-nav{margin-bottom:0.5rem;display:flex;align-items:center;justify-content:space-between;}
.ksui-datepicker-nav-btn{border-radius:0.25rem;padding:0.25rem;color:var(--ksui-dt-text,var(--ks-fg-muted,#a1a1aa));background:transparent;border:0;cursor:pointer;display:inline-flex;transition:background-color 0.15s ease,color 0.15s ease;}
.ksui-datepicker-nav-btn:hover{background:var(--ksui-dp-row-hover,var(--ks-border,rgba(39,39,42,0.5)));color:var(--ksui-dt-fg,var(--ks-fg,#ffffff));}
.ksui-datepicker-month-label{font-size:0.875rem;font-weight:500;color:var(--ksui-dt-fg,var(--ks-fg,#ffffff));}
.ksui-datepicker-dow{margin-bottom:0.25rem;display:grid;grid-template-columns:repeat(7,minmax(0,1fr));text-align:center;font-size:0.75rem;color:var(--ksui-dt-muted,var(--ks-fg-subtle,#71717a));}
.ksui-datepicker-dow span{padding:0.25rem 0;}
.ksui-datepicker-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:1px;}
.ksui-datepicker-cell{border-radius:0.25rem;padding:0.375rem 0;text-align:center;font-size:0.75rem;color:var(--ksui-dp-cell-text,var(--ks-fg,#ffffff));background:transparent;border:0;cursor:pointer;transition:background-color 0.15s ease,color 0.15s ease;}
.ksui-datepicker-cell:hover{background:var(--ksui-dp-row-hover,var(--ks-border,rgba(39,39,42,0.5)));color:var(--ksui-dt-fg,var(--ks-fg,#ffffff));}
.ksui-datepicker-cell-out{color:var(--ksui-dp-cell-out,var(--ks-border-strong,#3f3f46));}
.ksui-datepicker-cell-out:hover{background:var(--ksui-dp-preview-bg,var(--ks-border,rgba(39,39,42,0.5)));color:var(--ksui-dt-muted,var(--ks-fg-subtle,#71717a));}
.ksui-datepicker-cell-today{font-weight:500;color:var(--ksui-dt-accent,var(--ks-accent,#fbbf24));}
.ksui-datepicker-cell-selected{background:var(--ksui-dp-sel-bg,color-mix(in srgb, var(--ks-primary, #c9a961) 30%, transparent));font-weight:500;color:var(--ksui-dt-accent,var(--ks-accent,#fbbf24));}
.ksui-datepicker-cell-selected:hover{background:var(--ksui-dp-sel-bg,color-mix(in srgb, var(--ks-primary, #c9a961) 30%, transparent));color:var(--ksui-dt-accent,var(--ks-accent,#fbbf24));}
.ksui-datepicker-cell-preview{background:var(--ksui-dp-preview-bg,color-mix(in srgb, var(--ks-primary, #c9a961) 10%, transparent));font-weight:500;color:var(--ksui-dp-accent-soft,var(--ks-accent-hover,#fcd34d));}
.ksui-datepicker-cell-range-end{background:var(--ksui-dp-range-end-bg,color-mix(in srgb, var(--ks-primary, #c9a961) 40%, transparent));font-weight:500;color:var(--ksui-dp-accent-soft,var(--ks-accent-hover,#fcd34d));}
.ksui-datepicker-cell-range-end:hover{background:var(--ksui-dp-range-end-bg,color-mix(in srgb, var(--ks-primary, #c9a961) 40%, transparent));color:var(--ksui-dp-accent-soft,var(--ks-accent-hover,#fcd34d));}
.ksui-datepicker-cell-in-range{background:var(--ksui-dp-range-mid-bg,color-mix(in srgb, var(--ks-primary, #c9a961) 15%, transparent));color:var(--ksui-dp-accent-soft,var(--ks-accent-hover,#fcd34d));}
.ksui-datepicker-cell-in-range:hover{background:var(--ksui-dp-range-mid-bg,color-mix(in srgb, var(--ks-primary, #c9a961) 15%, transparent));color:var(--ksui-dp-accent-soft,var(--ks-accent-hover,#fcd34d));}
.ksui-datepicker-cell-range-preview{background:var(--ksui-dp-preview-bg,color-mix(in srgb, var(--ks-primary, #c9a961) 10%, transparent));color:var(--ksui-dp-accent-soft,var(--ks-accent-hover,#fcd34d));}
.ksui-datepicker-toggle-row{display:flex;align-items:center;justify-content:space-between;border-top:1px solid var(--ksui-dt-border,var(--ks-border,rgba(39,39,42,0.5)));padding:0.5rem 0.75rem;font-size:0.75rem;color:var(--ksui-dt-fg,var(--ks-fg,#ffffff));}
.ksui-datepicker-switch{position:relative;height:1rem;width:1.75rem;border-radius:9999px;padding:0.125rem;border:0;cursor:pointer;background:var(--ksui-dp-toggle-off,var(--ks-border-strong,#3f3f46));transition:background-color 0.15s ease;}
.ksui-datepicker-switch-on{background:var(--ksui-dp-toggle-on,color-mix(in srgb, var(--ks-primary, #c9a961) 80%, transparent));}
.ksui-datepicker-switch-knob{display:block;height:0.75rem;width:0.75rem;border-radius:9999px;background:#ffffff;transition:transform 0.15s ease;transform:translateX(0);}
.ksui-datepicker-switch-on .ksui-datepicker-switch-knob{transform:translateX(0.75rem);}
.ksui-datepicker-time-row{border-top:1px solid var(--ksui-dt-border,var(--ks-border,rgba(39,39,42,0.5)));padding:0.5rem 0.75rem;}
.ksui-datepicker-time-inner{display:flex;align-items:center;gap:0.5rem;}
.ksui-datepicker-time-icon{color:var(--ksui-dt-muted,var(--ks-fg-subtle,#71717a));display:inline-flex;}
.ksui-datepicker-time-input{flex:1 1 0%;border-radius:0.25rem;border:1px solid var(--ksui-dp-input-border,color-mix(in srgb, var(--ks-border-strong, #3f3f46) 50%, transparent));background:var(--ksui-dp-input-bg,var(--ks-border,rgba(39,39,42,0.5)));padding:0.25rem 0.5rem;font-size:0.75rem;color:var(--ksui-dt-fg,var(--ks-fg,#ffffff));outline:none;transition:border-color 0.15s ease;}
.ksui-datepicker-time-input::placeholder{color:var(--ksui-dt-muted,var(--ks-fg-subtle,#71717a));}
.ksui-datepicker-time-input:focus{border-color:var(--ksui-dt-accent-border,color-mix(in srgb, var(--ks-focus-ring, #c9a961) 50%, transparent));}
.ksui-datepicker-time-input-invalid{border-color:var(--ksui-dp-danger-border,color-mix(in srgb, var(--ks-danger, #ef4444) 50%, transparent));}
.ksui-datepicker-time-clear{border-radius:0.25rem;padding:0.125rem;color:var(--ksui-dt-muted,var(--ks-fg-subtle,#71717a));background:transparent;border:0;cursor:pointer;display:inline-flex;}
.ksui-datepicker-time-clear:hover{color:var(--ksui-dt-fg,var(--ks-fg,#ffffff));}
.ksui-datepicker-time-error{margin-top:0.25rem;font-size:0.75rem;color:var(--ksui-dp-danger,var(--ks-danger-fg,#f87171));}
.ksui-datepicker-footer{display:flex;align-items:center;justify-content:flex-end;border-top:1px solid var(--ksui-dt-border,var(--ks-border,rgba(39,39,42,0.5)));padding:0.5rem 0.75rem;}
.ksui-datepicker-footer-clear{font-size:0.75rem;color:var(--ksui-dt-muted,var(--ks-fg-subtle,#71717a));background:transparent;border:0;cursor:pointer;transition:color 0.15s ease;}
.ksui-datepicker-footer-clear:hover{color:var(--ksui-dp-danger,var(--ks-danger-fg,#f87171));}
`;

function ensureDatePickerStyle(): void {
  injectCSS(STYLE_ID, DATEPICKER_CSS);
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface DateRangeValue {
  start: string | null;
  end: string | null;
}

interface DatePickerSharedProps {
  placeholder?: string;
  /** Show the year on the trigger for every date except Today, Tomorrow and Yesterday. */
  alwaysShowYear?: boolean;
  /** Optional IANA time zone (e.g. "Asia/Manila") for today, quick options, parsing, and labels. */
  timeZone?: string;
  withTime?: boolean;
  disabled?: boolean;
  /** Accessible purpose label for the trigger, for example "Paid date". */
  ariaLabel?: string;
  /** Override the trigger button class entirely (escape hatch for custom triggers). */
  triggerClass?: string;
}

interface DatePickerSingleProps extends DatePickerSharedProps {
  range?: false;
  value: string | null;
  onChange: (date: string | null) => void;
}

interface DatePickerRangeProps extends DatePickerSharedProps {
  range: true;
  value: DateRangeValue;
  onChange: (range: DateRangeValue) => void;
}

export type DatePickerProps = DatePickerSingleProps | DatePickerRangeProps;

const DAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function toDateStr(y: number, m: number, d: number): string {
  return `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

interface SingleQuickOption {
  label: string;
  getDate: (tz?: string) => string;
}

interface RangeQuickOption {
  label: string;
  getRange: (tz?: string) => DateRangeValue;
}

const QUICK_OPTIONS_SINGLE: SingleQuickOption[] = [
  { label: "Today", getDate: (tz) => todayDateStr(tz) },
  { label: "Yesterday", getDate: (tz) => offsetDateStr(-1, tz) },
  { label: "Last week", getDate: (tz) => offsetDateStr(-7, tz) },
  { label: "Last month", getDate: (tz) => offsetMonthDateStr(-1, tz) },
];

const QUICK_OPTIONS_RANGE: RangeQuickOption[] = [
  { label: "Today", getRange: (tz) => ({ start: todayDateStr(tz), end: todayDateStr(tz) }) },
  {
    label: "Yesterday",
    getRange: (tz) => {
      const y = offsetDateStr(-1, tz);
      return { start: y, end: y };
    },
  },
  { label: "Last week", getRange: (tz) => ({ start: offsetDateStr(-6, tz), end: todayDateStr(tz) }) },
  { label: "Last month", getRange: (tz) => ({ start: offsetMonthDateStr(-1, tz), end: todayDateStr(tz) }) },
];

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function DatePicker(props: DatePickerProps) {
  ensureDatePickerStyle();
  const popoverMount = usePopoverMount();

  const isRange = (): boolean => (props as DatePickerProps).range === true;

  const singleValue = (): string | null =>
    isRange() ? null : ((props as DatePickerSingleProps).value ?? null);
  const rangeValue = (): DateRangeValue =>
    isRange()
      ? ((props as DatePickerRangeProps).value ?? { start: null, end: null })
      : { start: null, end: null };

  function emitSingle(value: string | null) {
    (props as DatePickerSingleProps).onChange(value);
  }
  function emitRange(value: DateRangeValue) {
    (props as DatePickerRangeProps).onChange(value);
  }

  const [open, setOpen] = createSignal(false);
  const [inputValue, setInputValue] = createSignal("");
  const [endInputValue, setEndInputValue] = createSignal("");
  const [activeField, setActiveField] = createSignal<"start" | "end">("start");
  const [preview, setPreview] = createSignal<ParsedDate | null>(null);
  const [time, setTime] = createSignal<string | undefined>(undefined);
  const [popoverPos, setPopoverPos] = createSignal({ top: 0, left: 0 });
  const [hoverDate, setHoverDate] = createSignal<string | null>(null);
  // When range mode is allowed, this reflects whether the user has actually
  // toggled "End date" on. Stays false (single-date UI) until the user opts in.
  const [endActive, setEndActive] = createSignal(false);
  // Whether the calendar/inputs are currently behaving as a range picker.
  const isRangeActive = (): boolean => isRange() && endActive();
  // Single source of truth for the popover's numeric width. openPicker (initial
  // position), reposition (on scroll/resize), and the rendered <div> all read
  // from here so they cannot drift apart and clamp to different left
  // coordinates when the trigger sits near the right edge of the viewport.
  const popoverPxWidth = (): number => (isRangeActive() ? 360 : 320);

  const initialToday = getCalendarDate(new Date(), props.timeZone);
  const [viewYear, setViewYear] = createSignal(initialToday.year);
  const [viewMonth, setViewMonth] = createSignal(initialToday.month);

  let inputRef: HTMLInputElement | undefined;
  let endInputRef: HTMLInputElement | undefined;
  let popoverRef: HTMLDivElement | undefined;
  // Separate ref for the portaled popover panel — popoverRef tracks the
  // in-tree trigger wrapper, popoverPanelRef tracks the panel rendered into
  // document.body. Both must be excluded from the outside-click handler;
  // otherwise clicks inside the calendar grid would dismiss it because the
  // wrapper no longer contains the portaled panel.
  let popoverPanelRef: HTMLDivElement | undefined;
  let backdropRef: HTMLDivElement | undefined;
  let triggerRef: HTMLButtonElement | undefined;

  const todayStrNow = () => todayDateStr(props.timeZone);

  const normalizedSingle = createMemo(() => {
    const v = singleValue();
    return v ? normalizeDate(v) : null;
  });
  const normalizedStart = createMemo(() => {
    const v = rangeValue().start;
    return v ? normalizeDate(v) : null;
  });
  const normalizedEnd = createMemo(() => {
    const v = rangeValue().end;
    return v ? normalizeDate(v) : null;
  });

  // ── Calendar grid ──────────────────────────────────────────────────────────

  const monthLabel = createMemo(() => {
    const d = new Date(Date.UTC(viewYear(), viewMonth(), 1, 12));
    return d.toLocaleDateString("en-US", { timeZone: "UTC", month: "long", year: "numeric" });
  });

  const calendarDays = createMemo(() => {
    const y = viewYear();
    const m = viewMonth();
    const firstDay = new Date(Date.UTC(y, m, 1)).getUTCDay();
    const daysInMonth = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    const daysInPrev = new Date(Date.UTC(y, m, 0)).getUTCDate();

    const cells: { day: number; dateStr: string; current: boolean }[] = [];

    for (let i = firstDay - 1; i >= 0; i--) {
      const d = daysInPrev - i;
      const pm = m === 0 ? 11 : m - 1;
      const py = m === 0 ? y - 1 : y;
      cells.push({ day: d, dateStr: toDateStr(py, pm, d), current: false });
    }

    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ day: d, dateStr: toDateStr(y, m, d), current: true });
    }

    const remaining = 42 - cells.length;
    for (let d = 1; d <= remaining; d++) {
      const nm = m === 11 ? 0 : m + 1;
      const ny = m === 11 ? y + 1 : y;
      cells.push({ day: d, dateStr: toDateStr(ny, nm, d), current: false });
    }

    return cells;
  });

  // ── Navigation ─────────────────────────────────────────────────────────────

  function prevMonth() {
    if (viewMonth() === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function nextMonth() {
    if (viewMonth() === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  // ── Selection ──────────────────────────────────────────────────────────────

  function selectDateSingle(dateStr: string) {
    emitSingle(dateStr);
    setInputValue(formatDateEditable(dateStr));
    setPreview(null);
    // withTime needs the popover to stay open so the user can still edit the
    // time field below; otherwise the day pick IS the whole selection.
    if (!props.withTime) closePicker();
  }

  function selectDateRange(dateStr: string) {
    // Range-mode click rules:
    //   1. The click only writes the field that's currently active. The other
    //      bound is preserved (e.g. picking a new start does NOT clobber an
    //      existing end). The previous version collapsed end onto start, which
    //      forced the user to re-pick end after every start change — that's
    //      what made the calendar look like it "lost" the end highlight.
    //   2. If the new pick would invert the range (start > end after a start
    //      click, or end < start after an end click), swap the bounds so the
    //      stored range stays valid. Notion / Linear behave this way; the
    //      alternative (showing an invalid range or wiping the other bound) is
    //      worse for the user.
    //   3. Focus and activeField never change here. The caller's input keeps
    //      its caret so they can keep typing or click another date.
    const cur = rangeValue();
    const field = activeField();

    let nextStart = cur.start;
    let nextEnd = cur.end;

    if (field === "start") {
      nextStart = dateStr;
      if (nextEnd && nextStart > nextEnd) {
        [nextStart, nextEnd] = [nextEnd, nextStart];
      }
    } else {
      nextEnd = dateStr;
      if (nextStart && nextEnd < nextStart) {
        [nextStart, nextEnd] = [nextEnd, nextStart];
      }
    }

    emitRange({ start: nextStart, end: nextEnd });
    setInputValue(nextStart ? formatDateEditable(nextStart) : "");
    setEndInputValue(nextEnd ? formatDateEditable(nextEnd) : "");
    setPreview(null);
    // Deliberately does NOT close: range mode picks two dates across two
    // clicks (start, then end), so the popover must stay open between them.
    // Closing here would strand the user after the first click with no way
    // to pick the second bound.
  }

  /**
   * Called when range mode is allowed by the caller (range=true) but the user
   * has not toggled "End date" on. Behaves like single-date selection — both
   * start and end are set to the picked date so the caller's filter applies to
   * exactly that day, matching the prior single-date behavior.
   */
  function selectDateRangeStartOnly(dateStr: string) {
    emitRange({ start: dateStr, end: dateStr });
    setInputValue(formatDateEditable(dateStr));
    setPreview(null);
    // The End-date toggle is off, so this click IS a completed single-day
    // pick (no withTime row exists in range mode — see the `!isRange()` guard
    // on the time section below), unlike selectDateSingle's withTime check.
    closePicker();
  }

  function selectDate(dateStr: string) {
    if (isRangeActive()) selectDateRange(dateStr);
    else if (isRange()) selectDateRangeStartOnly(dateStr);
    else selectDateSingle(dateStr);
  }

  function applyQuickRange(range: DateRangeValue) {
    // If the picked range covers more than one day, auto-enable the End-date
    // toggle so the calendar/inputs reflect the range the user just chose.
    if (range.end && range.end !== range.start) setEndActive(true);
    emitRange(range);
    setInputValue(range.start ? formatDateEditable(range.start) : "");
    setEndInputValue(range.end ? formatDateEditable(range.end) : "");
    setPreview(null);
    // A quick-range preset sets both bounds atomically in one click, unlike a
    // day-cell pick in selectDateRange — there's no second date left to pick.
    closePicker();
  }

  function clear(e?: MouseEvent) {
    e?.stopPropagation();
    if (isRange()) emitRange({ start: null, end: null });
    else emitSingle(null);
    setTime(undefined);
    setInputValue("");
    setEndInputValue("");
    setPreview(null);
    setHoverDate(null);
    setActiveField("start");
    setOpen(false);
  }

  function setViewToAnchor() {
    const anchor = isRange() ? (normalizedStart() ?? normalizedEnd()) : normalizedSingle();
    const m = anchor?.match(/^(\d{4})-(\d{2})-\d{2}$/);
    if (m) {
      setViewYear(Number(m[1]));
      setViewMonth(Number(m[2]) - 1);
    } else {
      const nowParts = getCalendarDate(new Date(), props.timeZone);
      setViewYear(nowParts.year);
      setViewMonth(nowParts.month);
    }
  }

  function seedInputsFromValue() {
    if (isRange()) {
      const r = rangeValue();
      // Re-derive toggle state from current value: a true date span (start≠end)
      // means the user previously turned the toggle on; a single day or empty
      // value means the toggle stays off.
      const span = !!r.start && !!r.end && r.start !== r.end;
      setEndActive(span);
      setInputValue(r.start ? formatDateEditable(r.start) : "");
      setEndInputValue(r.end ? formatDateEditable(r.end) : "");
      setActiveField(r.start && !r.end ? "end" : "start");
    } else {
      const v = singleValue();
      setInputValue(v ? formatDateEditable(v) : "");
    }
  }

  function openPicker() {
    if (props.disabled || open()) return;
    setViewToAnchor();
    seedInputsFromValue();
    setPreview(null);
    setHoverDate(null);
    // Compute the popover's position BEFORE flipping `open` to true. The trigger
    // is already in the DOM, so getBoundingClientRect is valid right now; doing
    // the math here means the popover renders at the right coordinates on its
    // very first paint instead of briefly flashing at top:0/left:0 and then
    // jumping into place inside the next animation frame.
    if (triggerRef) {
      const rect = triggerRef.getBoundingClientRect();
      const vw = window.innerWidth;
      const width = popoverPxWidth();
      setPopoverPos({
        top: rect.bottom + 8,
        left: Math.max(8, Math.min(rect.left, vw - (width + 10))),
      });
    }
    setOpen(true);
    // Focus still has to wait one frame for the input element to be in the DOM.
    requestAnimationFrame(() => {
      inputRef?.focus();
      inputRef?.select();
    });
  }

  /**
   * Closes the popover after a completed selection and returns focus to the
   * trigger. Distinct from the outside-click/Escape close paths (which stay
   * untouched): those close in response to the user looking elsewhere, so
   * stealing focus back to the trigger there would fight whatever they just
   * clicked (e.g. a modal's submit button) — the exact bug this fixes.
   */
  function closePicker() {
    setOpen(false);
    triggerRef?.focus();
  }

  // ── Text input handling ────────────────────────────────────────────────────

  function handleInput(e: InputEvent, field: "start" | "end") {
    const val = (e.currentTarget as HTMLInputElement).value;
    if (field === "start") setInputValue(val);
    else setEndInputValue(val);
    setActiveField(field);

    const parsed = parseDateInput(val, undefined, { timeZone: props.timeZone });
    setPreview(parsed);

    const m = parsed?.date.match(/^(\d{4})-(\d{2})-\d{2}$/);
    if (m) {
      setViewYear(Number(m[1]));
      setViewMonth(Number(m[2]) - 1);
    }
  }

  function handleKeyDown(e: KeyboardEvent) {
    if (e.key === "Enter") {
      const p = preview();
      if (p) {
        if (p.time) setTime(p.time);
        selectDate(p.date);
      }
    }
    if (e.key === "Escape") {
      setOpen(false);
    }
  }

  // ── Time input ─────────────────────────────────────────────────────────────

  const [timeInput, setTimeInput] = createSignal("");
  const [timeValid, setTimeValid] = createSignal(true);

  function handleTimeInput(e: InputEvent) {
    const val = (e.currentTarget as HTMLInputElement).value;
    setTimeInput(val);
  }

  function handleTimeBlur() {
    const val = timeInput().trim();
    if (!val) {
      setTime(undefined);
      setTimeValid(true);
      return;
    }
    const parsed = parseDateInput(`today ${val}`, undefined, { timeZone: props.timeZone });
    if (parsed?.time) {
      setTime(parsed.time);
      setTimeValid(true);
      setTimeInput(formatTimeDisplay(parsed.time));
    } else {
      setTimeValid(false);
    }
  }

  function handleTimeKeyDown(e: KeyboardEvent) {
    if (e.key === "Enter") {
      (e.currentTarget as HTMLInputElement).blur();
    }
  }

  createEffect(
    on(time, (t) => {
      if (t) setTimeInput(formatTimeDisplay(t));
    }),
  );

  // ── Click outside ──────────────────────────────────────────────────────────

  function handleClickOutside(e: MouseEvent) {
    if (
      popoverRef &&
      !popoverRef.contains(e.target as Node) &&
      triggerRef &&
      !triggerRef.contains(e.target as Node) &&
      (!popoverPanelRef || !popoverPanelRef.contains(e.target as Node)) &&
      (!backdropRef || !backdropRef.contains(e.target as Node))
    ) {
      setOpen(false);
    }
  }

  onMount(() => {
    document.addEventListener("mousedown", handleClickOutside);
    onCleanup(() => document.removeEventListener("mousedown", handleClickOutside));
  });

  // ── Reposition on scroll / resize ──────────────────────────────────────────
  function reposition() {
    if (!triggerRef) return;
    const rect = triggerRef.getBoundingClientRect();
    const vw = window.innerWidth;
    const width = popoverPxWidth();
    setPopoverPos({
      top: rect.bottom + 8,
      left: Math.max(8, Math.min(rect.left, vw - (width + 10))),
    });
  }

  createEffect(() => {
    if (!open()) return;
    window.addEventListener("scroll", reposition, { passive: true, capture: true });
    window.addEventListener("resize", reposition);
    onCleanup(() => {
      window.removeEventListener("scroll", reposition, { capture: true } as EventListenerOptions);
      window.removeEventListener("resize", reposition);
    });
  });

  // ── Display value ──────────────────────────────────────────────────────────

  const formatTrigger = (value: string) =>
    formatDateDisplay(value, { alwaysShowYear: props.alwaysShowYear, timeZone: props.timeZone });
  const displayValue = createMemo(() => {
    if (isRange()) {
      const r = rangeValue();
      if (!r.start && !r.end) return null;
      // Only one bound set ⇒ show just that date (no arrow). Both bounds set
      // and equal ⇒ single date. Otherwise ⇒ range.
      if (!r.start || !r.end) return formatTrigger((r.start || r.end)!);
      const [s, e] = [formatTrigger(r.start), formatTrigger(r.end)];
      return r.start === r.end ? s : `${s} → ${e}`;
    }
    const v = singleValue();
    if (!v) return null;
    const text = formatTrigger(v);
    const t = time();
    return t ? `${text} ${formatTimeDisplay(t)}` : text;
  });

  const hasValue = (): boolean => {
    if (isRange()) {
      const r = rangeValue();
      return !!(r.start || r.end);
    }
    return !!singleValue();
  };

  // ── Cell-state classifier (range mode) ─────────────────────────────────────

  function hoverPreviewState(dateStr: string, start: string): "preview" | null {
    const hov = hoverDate();
    if (!(hov && activeField() === "end")) return null;
    const lo = start < hov ? start : hov;
    const hi = start < hov ? hov : start;
    if (dateStr > lo && dateStr < hi) return "preview";
    if (dateStr === hov && hov !== start) return "preview";
    return null;
  }

  function rangeCellState(dateStr: string): "start" | "end" | "in-range" | "preview" | null {
    if (!isRangeActive()) return null;
    const r = rangeValue();
    const start = r.start ? normalizeDate(r.start) : null;
    const end = r.end ? normalizeDate(r.end) : null;

    if (start && dateStr === start) return "start";
    if (end && dateStr === end) return "end";
    if (start && end && dateStr > start && dateStr < end) return "in-range";

    if (start && !end) return hoverPreviewState(dateStr, start);
    return null;
  }

  // ── Render ─────────────────────────────────────────────────────────────────

  const popoverWidth = () =>
    isRangeActive() ? "min(22.5rem,calc(100vw-2rem))" : "min(20rem,calc(100vw-2rem))";

  const [focusedDayIndex, setFocusedDayIndex] = createSignal(0);
  const dayButtonRefs: (HTMLButtonElement | undefined)[] = [];
  const gridFocus = createGridFocus({
    count: () => calendarDays().length,
    columns: 7,
    activeIndex: focusedDayIndex,
    onActiveChange: (idx) => {
      setFocusedDayIndex(idx);
      dayButtonRefs[idx]?.focus();
    },
    onBoundary: (dir) => {
      if (dir === "prev") prevMonth();
      else nextMonth();
      queueMicrotask(() => {
        const nextIdx = dir === "prev" ? Math.max(0, calendarDays().length - 1) : 0;
        setFocusedDayIndex(nextIdx);
        dayButtonRefs[nextIdx]?.focus();
      });
    },
  });

  const stateAttr = (): "open" | "closed" => (open() ? "open" : "closed");

  return (
    <div class="ksui-datepicker" ref={popoverRef} data-state={stateAttr()}>
      {/* Trigger button */}
      <button
        ref={triggerRef}
        onClick={openPicker}
        type="button"
        data-state={stateAttr()}
        aria-label={props.ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={open()}
        disabled={props.disabled}
        class={
          props.triggerClass ??
          `ksui-datepicker-trigger ${hasValue() ? "ksui-datepicker-trigger-active" : ""}`
        }
      >
        <Calendar size={14} />
        <span>{displayValue() ?? props.placeholder ?? "Pick date"}</span>
      </button>
      {/* Clear button */}
      <Show when={hasValue()}>
        <button type="button" aria-label="Clear date" class="ksui-datepicker-clear-btn" onClick={clear}>
          <X size={14} />
        </button>
      </Show>

      {/* Popover — portaled to document.body (or the ancestor dialog's
          element, see modal-layer.ts) so ancestor clip-path / overflow
          (sheet modals use clip-path corners) doesn't clip the calendar. */}
      <Show when={open()}>
        <Portal mount={popoverMount()}>
          <div
            ref={(el) => {
              backdropRef = el;
            }}
            class="ksui-datepicker-backdrop"
            data-testid="datepicker-backdrop"
            aria-hidden="true"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              closePicker();
            }}
          />
          <div
            ref={(el) => {
              popoverPanelRef = el;
              onCleanup(useTopLayer(el));
            }}
            data-testid="datepicker-popover"
            data-state={stateAttr()}
            class="ksui-datepicker-popover"
            style={{
              top: `${popoverPos().top}px`,
              left: `${popoverPos().left}px`,
              width: popoverWidth(),
              // Keep the popover inside the viewport on short screens (mobile,
              // or when the trigger sits near the bottom). Without this, the
              // calendar's lower rows fall off the bottom of the screen with
              // no scroll path — `position: fixed` ignores page scroll.
              "max-height": `calc(100vh - ${popoverPos().top}px - 8px)`,
            }}
          >
            {/* Text input(s) */}
            <div class="ksui-datepicker-section-bordered">
              <Show when={!isRangeActive()}>
                <input
                  ref={inputRef}
                  type="text"
                  value={inputValue()}
                  onInput={(e) => handleInput(e, "start")}
                  onKeyDown={handleKeyDown}
                  placeholder="Type a date... dec 3, yesterday, last week"
                  class="ksui-datepicker-input"
                />
              </Show>
              <Show when={isRangeActive()}>
                <div class="ksui-datepicker-range-row">
                  <input
                    ref={inputRef}
                    type="text"
                    value={inputValue()}
                    onInput={(e) => handleInput(e, "start")}
                    onFocus={() => setActiveField("start")}
                    onKeyDown={handleKeyDown}
                    placeholder="Start"
                    data-testid="datepicker-range-start"
                    class={`ksui-datepicker-input ksui-datepicker-range-input ${
                      activeField() === "start" ? "ksui-datepicker-range-input-active" : ""
                    }`}
                  />
                  <span class="ksui-datepicker-range-sep">to</span>
                  <input
                    ref={endInputRef}
                    type="text"
                    value={endInputValue()}
                    onInput={(e) => handleInput(e, "end")}
                    onFocus={() => setActiveField("end")}
                    onKeyDown={handleKeyDown}
                    placeholder="End"
                    data-testid="datepicker-range-end"
                    class={`ksui-datepicker-input ksui-datepicker-range-input ${
                      activeField() === "end" ? "ksui-datepicker-range-input-active" : ""
                    }`}
                  />
                </div>
              </Show>
              <Show when={preview()}>
                <div class="ksui-datepicker-preview">
                  <span class="ksui-datepicker-preview-chip">
                    {formatDateDisplay(preview()!.date, { timeZone: props.timeZone })}
                    {preview()!.time && ` at ${formatTimeDisplay(preview()!.time!)}`}
                  </span>
                  <span class="ksui-datepicker-preview-hint">Press Enter to select</span>
                </div>
              </Show>
            </div>

            {/* Quick options. In range mode the picker emits a range shape regardless
              of toggle state, but the labels still match what the user sees: a single
              date when the End-date toggle is off, a span when it's on. */}
            <div class="ksui-datepicker-quick">
              <Show when={!isRange()}>
                <For each={QUICK_OPTIONS_SINGLE}>
                  {(opt) => (
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => selectDate(opt.getDate(props.timeZone))}
                      class={`ksui-datepicker-quick-btn ${
                        normalizedSingle() === opt.getDate(props.timeZone) ? "ksui-datepicker-quick-btn-active" : ""
                      }`}
                    >
                      {opt.label}
                    </button>
                  )}
                </For>
              </Show>
              <Show when={isRange()}>
                <For each={QUICK_OPTIONS_RANGE}>
                  {(opt) => {
                    const isActive = () => {
                      const r = rangeValue();
                      const target = opt.getRange(props.timeZone);
                      return r.start === target.start && r.end === target.end;
                    };
                    return (
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => applyQuickRange(opt.getRange(props.timeZone))}
                        class={`ksui-datepicker-quick-btn ${
                          isActive() ? "ksui-datepicker-quick-btn-active" : ""
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  }}
                </For>
              </Show>
            </div>

            {/* Calendar */}
            <div class="ksui-datepicker-section">
              {/* Month nav */}
              <div class="ksui-datepicker-nav">
                <button type="button" aria-label={`Previous month from ${monthLabel()}`} onClick={prevMonth} class="ksui-datepicker-nav-btn">
                  <ChevronLeft size={16} />
                </button>
                <span class="ksui-datepicker-month-label">{monthLabel()}</span>
                <button type="button" aria-label={`Next month from ${monthLabel()}`} onClick={nextMonth} class="ksui-datepicker-nav-btn">
                  <ChevronRight size={16} />
                </button>
              </div>

              {/* Day headers */}
              <div class="ksui-datepicker-dow">
                <For each={DAYS}>{(d) => <span>{d}</span>}</For>
              </div>

              {/* Day cells */}
              <div
                class="ksui-datepicker-grid"
                role="grid"
                aria-label={monthLabel()}
                onKeyDown={(e) => {
                  gridFocus.onKeyDown(e);
                }}
              >
                <For each={calendarDays()}>
                  {(cell, idx) => {
                    // Single-style "selected" covers both the no-range path
                    // (highlight `value`) and the range-but-toggle-off path
                    // (highlight `value.start`, since end isn't in play yet).
                    const isSelectedSingle = () => {
                      if (isRangeActive()) return false;
                      if (!isRange()) return normalizedSingle() === cell.dateStr;
                      return normalizedStart() === cell.dateStr;
                    };
                    const isPreviewSingle = () =>
                      !isRangeActive() && preview()?.date === cell.dateStr && !isSelectedSingle();
                    const isToday = () => cell.dateStr === todayStrNow();
                    const rangeState = createMemo(() => rangeCellState(cell.dateStr));
                    const cellStateClass = (): string => {
                      if (!cell.current) return "ksui-datepicker-cell-out";
                      const rs = rangeState();
                      if (rs === "start" || rs === "end") return "ksui-datepicker-cell-range-end";
                      if (rs === "in-range") return "ksui-datepicker-cell-in-range";
                      if (rs === "preview") return "ksui-datepicker-cell-range-preview";
                      if (isSelectedSingle()) return "ksui-datepicker-cell-selected";
                      if (isPreviewSingle()) return "ksui-datepicker-cell-preview";
                      if (isToday()) return "ksui-datepicker-cell-today";
                      return "";
                    };
                    return (
                      <button
                        ref={(el) => (dayButtonRefs[idx()] = el)}
                        type="button"
                        tabIndex={gridFocus.tabIndexFor(idx())}
                        data-highlighted={focusedDayIndex() === idx() ? "" : undefined}
                        onFocus={() => setFocusedDayIndex(idx())}
                        // Keep focus on whichever text input was active so the
                        // user can keep typing after clicking a date. Without
                        // this, the click moves focus to the day button and the
                        // input loses its caret.
                        onMouseDown={(e) => e.preventDefault()}
                        onMouseEnter={() => isRangeActive() && setHoverDate(cell.dateStr)}
                        onMouseLeave={() => isRangeActive() && setHoverDate(null)}
                        class={`ksui-datepicker-cell ${cellStateClass()}`}
                        onClick={() => selectDate(cell.dateStr)}
                      >
                        {cell.day}
                      </button>
                    );
                  }}
                </For>
              </div>
            </div>

            {/* End-date toggle (only when caller has opted in via range=true). */}
            <Show when={isRange()}>
              <div class="ksui-datepicker-toggle-row">
                <span>End date</span>
                <button
                  type="button"
                  role="switch"
                  aria-label="End date"
                  aria-checked={endActive()}
                  data-testid="datepicker-end-date-toggle"
                  onClick={() => {
                    const next = !endActive();
                    setEndActive(next);
                    if (!next) {
                      // Toggling off: collapse end onto start so the filter is a
                      // single day. If start is empty, clear end too.
                      const r = rangeValue();
                      emitRange({ start: r.start, end: r.start });
                      setEndInputValue(r.start ? formatDateEditable(r.start) : "");
                    } else {
                      // Toggling on: focus the end input so the user can pick.
                      setActiveField("end");
                      requestAnimationFrame(() => endInputRef?.focus());
                    }
                  }}
                  class={`ksui-datepicker-switch ${endActive() ? "ksui-datepicker-switch-on" : ""}`}
                >
                  <span class="ksui-datepicker-switch-knob" />
                </button>
              </div>
            </Show>

            {/* Time input (single mode only) */}
            <Show when={props.withTime && !isRange()}>
              <div class="ksui-datepicker-time-row">
                <div class="ksui-datepicker-time-inner">
                  <span class="ksui-datepicker-time-icon">
                    <Clock size={14} />
                  </span>
                  <input
                    type="text"
                    value={timeInput()}
                    onInput={handleTimeInput}
                    onBlur={handleTimeBlur}
                    onKeyDown={handleTimeKeyDown}
                    placeholder="7pm, 7:00pm, 19:00"
                    class={`ksui-datepicker-time-input ${
                      timeValid() ? "" : "ksui-datepicker-time-input-invalid"
                    }`}
                  />
                  <Show when={time()}>
                    <button
                      type="button"
                      onClick={() => {
                        setTime(undefined);
                        setTimeInput("");
                        setTimeValid(true);
                      }}
                      class="ksui-datepicker-time-clear"
                    >
                      <X size={12} />
                    </button>
                  </Show>
                </div>
                <Show when={!timeValid()}>
                  <p class="ksui-datepicker-time-error">Try: 5pm, 5:30pm, or 17:00</p>
                </Show>
              </div>
            </Show>

            {/* Footer — only shown when there is a value to clear. The "Today"
              shortcut already lives in the quick-options strip above, so a
              duplicate here would be redundant. */}
            <Show when={hasValue()}>
              <div class="ksui-datepicker-footer">
                <button type="button" class="ksui-datepicker-footer-clear" onClick={() => clear()}>
                  Clear
                </button>
              </div>
            </Show>
          </div>
        </Portal>
      </Show>
    </div>
  );
}
