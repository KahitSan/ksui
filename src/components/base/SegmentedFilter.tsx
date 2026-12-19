import { For, type Component, type JSX } from "solid-js";
import { Dynamic } from "solid-js/web";
export type SegmentedFilterIcon = Component<{ size?: number; class?: string }>;

/** One choice in the segmented row. A bare string uses the value as the label
 *  and is rendered capitalized; an object lets the caller supply an explicit
 *  label that is NOT capitalized (for buckets or other non-status toggles).
 *  `disabled` mutes the segment and pulls it out of roving arrow-key nav;
 *  `disabledNote` (shown only when disabled) explains why via title + sr-only
 *  text, since a muted, unclickable control is otherwise unexplained. */
export type SegmentedFilterOption =
  | string
  | { value: string; label: string; icon?: SegmentedFilterIcon; disabled?: boolean; disabledNote?: string };

export interface SegmentedFilterProps {
  /** The available segments, left to right. */
  options: SegmentedFilterOption[];
  /** The currently active value. Matched against each option's value. */
  value: string;
  /** Called with the chosen value when a segment is clicked. */
  onChange: (value: string) => void;
  /** Prefix for each segment's data-testid (`${prefix}-${value}`). */
  testIdPrefix?: string;
  /** Extra classes on the outer bordered row. */
  class?: string;
  /** Accessible label for the radiogroup wrapper (WAI-ARIA radiogroup pattern). */
  ariaLabel?: string;
  /** Keep long rows reachable on narrow screens with horizontal scrolling. */
  scrollable?: boolean;
  /** Stretch the row to fill its container with equal-width segments. */
  fullWidth?: boolean;
}

// A rounded bordered row of segment buttons with one active at a time.
// Presentational only and domain free: the caller passes the segment values
// and the active value, so there are no status literals baked in here.
// Semantics follow the WAI-ARIA radiogroup pattern (role="radiogroup" +
// role="radio"/aria-checked per segment + roving tabindex + arrow-key nav) so
// this reads as a single control, not a strip of unrelated buttons.
export default function SegmentedFilter(props: SegmentedFilterProps): JSX.Element {
  const buttonRefs: (HTMLButtonElement | undefined)[] = [];
  const optionOf = (o: SegmentedFilterOption) =>
    typeof o === "string"
      ? { value: o, label: o, icon: undefined as SegmentedFilterIcon | undefined, capitalize: true, disabled: false, disabledNote: undefined as string | undefined }
      : { icon: undefined as SegmentedFilterIcon | undefined, disabled: false, disabledNote: undefined as string | undefined, ...o, capitalize: false };

  const currentIndex = () => {
    const i = props.options.findIndex((o) => optionOf(o).value === props.value);
    return i >= 0 ? i : 0;
  };

  // Roving nav must skip disabled segments while preserving the requested
  // direction (Home/End pass direction 1 since idx is already the boundary);
  // a full lap finding no enabled option is the only way this doesn't move.
  const selectByIndex = (idx: number, direction: 1 | -1 = 1) => {
    const list = props.options;
    if (list.length === 0) return;
    for (let step = 0, cursor = idx; step < list.length; step++, cursor += direction) {
      const wrapped = ((cursor % list.length) + list.length) % list.length;
      if (optionOf(list[wrapped]).disabled) continue;
      props.onChange(optionOf(list[wrapped]).value);
      buttonRefs[wrapped]?.focus();
      return;
    }
  };

  const onKeyDown = (e: KeyboardEvent) => {
    switch (e.key) {
      case "ArrowRight":
      case "ArrowDown":
        e.preventDefault();
        selectByIndex(currentIndex() + 1, 1);
        break;
      case "ArrowLeft":
      case "ArrowUp":
        e.preventDefault();
        selectByIndex(currentIndex() - 1, -1);
        break;
      case "Home":
        e.preventDefault();
        selectByIndex(0, 1);
        break;
      case "End":
        e.preventDefault();
        selectByIndex(props.options.length - 1, -1);
        break;
    }
  };

  return (
    <div
      role="radiogroup"
      aria-label={props.ariaLabel}
      class={`flex rounded-lg border border-[var(--ks-border,rgba(39,39,42,0.5))] ${props.fullWidth ? "w-full " : ""}${props.scrollable ? "max-w-full overflow-x-auto" : "overflow-hidden"} ${props.class ?? ""}`}
      onKeyDown={onKeyDown}
    >
      <For each={props.options}>
        {(o, i) => {
          const opt = optionOf(o);
          const selected = () => props.value === opt.value;
          // Default tab stop falls to the first enabled option when nothing
          // is selected yet, so an all-disabled-first row is still reachable.
          const firstEnabledIndex = () => {
            const idx = props.options.findIndex((candidate) => !optionOf(candidate).disabled);
            return idx >= 0 ? idx : 0;
          };
          const isTabStop = () => selected() || (!props.value && i() === firstEnabledIndex());
          const noteId = `${props.testIdPrefix ?? "segmented"}-${opt.value}-note`;
          return (
            <button
              ref={(el) => (buttonRefs[i()] = el)}
              type="button"
              role="radio"
              aria-checked={selected()}
              aria-disabled={opt.disabled}
              aria-describedby={opt.disabled && opt.disabledNote ? noteId : undefined}
              title={opt.disabled ? opt.disabledNote : undefined}
              tabIndex={opt.disabled ? -1 : isTabStop() ? 0 : -1}
              data-testid={props.testIdPrefix ? `${props.testIdPrefix}-${opt.value}` : undefined}
              onClick={() => {
                if (opt.disabled) return;
                props.onChange(opt.value);
              }}
              class="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs transition-colors"
              classList={{
                "flex-1 min-w-0": props.fullWidth,
                "shrink-0": !props.fullWidth,
                capitalize: opt.capitalize,
                "cursor-not-allowed": opt.disabled,
                "cursor-pointer": !opt.disabled,
                "bg-[var(--ks-accent,#fbbf24)]/20 text-[var(--ks-accent,#fbbf24)]": selected() && !opt.disabled,
                "text-[var(--ks-fg-subtle,#71717a)]": opt.disabled,
                "text-[var(--ks-fg-muted,#a1a1aa)] hover:text-[var(--ks-fg,#ffffff)] hover:bg-[var(--ks-surface-raised,#1a1a1a)]":
                  !selected() && !opt.disabled,
              }}
            >
              {opt.icon ? <Dynamic component={opt.icon} size={14} aria-hidden="true" /> : null}
              {opt.label}
              {opt.disabled && opt.disabledNote ? (
                <span id={noteId} class="sr-only">
                  {opt.disabledNote}
                </span>
              ) : null}
            </button>
          );
        }}
      </For>
    </div>
  );
}
