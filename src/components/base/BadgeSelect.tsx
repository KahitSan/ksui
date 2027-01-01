import { createEffect, createMemo, createSignal, createUniqueId, For, Show, type JSX } from "solid-js";
import { Portal } from "solid-js/web";
import { createListboxNav } from "../../behaviors/listbox-nav";
import { createPopupLayer } from "../../behaviors/popup-layer";
import { createTypeahead } from "../../behaviors/typeahead";

export interface BadgeSelectOption {
  /** Stable identity of the option (what `value` matches and `onChange` emits). */
  value: string;
  label: string;
  description?: string;
}

export interface BadgeSelectProps {
  /** Currently-selected option value. */
  value: string;
  options: BadgeSelectOption[];
  disabled?: boolean;
  loading?: boolean;
  /** Map the selected value to the trigger badge's classes (DI). Defaults to a
   *  neutral zinc chip — the caller injects its own tone mapping. */
  badgeClass?: (value: string) => string;
  /** Optional custom render function for the trigger badge content. */
  renderBadge?: (info: { value: string; label: string; busy: boolean }) => JSX.Element;
  onChange: (next: string) => void | Promise<void>;
  /** Show the inline search box when options exceed this count. Default 5. */
  searchThreshold?: number;
  searchPlaceholder?: string;
  /** Tooltip on the trigger when enabled. Default "Click to change". */
  title?: string;
  /** Empty-state copy when there are no options at all. Default "No options". */
  emptyLabel?: string;
  /** Empty-state copy when a search filters everything out. Default "No matching options". */
  emptyFilteredLabel?: string;
  /** Copy shown while `loading`. Default "Fetching options". */
  loadingLabel?: string;
  testId?: string;
}

const POPUP_MIN_WIDTH = 200;
const POPUP_MAX_HEIGHT = 320;
const DEFAULT_SEARCH_THRESHOLD = 5;

export default function BadgeSelect(props: BadgeSelectProps): JSX.Element {
  const uid = createUniqueId();
  const listboxId = `${uid}-listbox`;
  const [open, setOpen] = createSignal(false);
  const [busy, setBusy] = createSignal(false);
  const [query, setQuery] = createSignal("");
  let triggerRef: HTMLButtonElement | undefined;
  let popupRef: HTMLDivElement | undefined;
  let searchRef: HTMLInputElement | undefined;
  let listboxRef: HTMLDivElement | undefined;

  const threshold = () => props.searchThreshold ?? DEFAULT_SEARCH_THRESHOLD;
  const showSearch = () => (props.options?.length ?? 0) > threshold();

  const filtered = createMemo(() => {
    const q = query().trim().toLowerCase();
    if (!q) return props.options;
    return props.options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        o.value.toLowerCase().includes(q) ||
        (o.description?.toLowerCase().includes(q) ?? false),
    );
  });

  const defaultBadge = () =>
    "bg-[var(--ks-surface-raised,#1a1a1a)] text-[var(--ks-fg-muted,#a1a1aa)] border border-transparent";
  const badgeClass = () => props.badgeClass?.(props.value) ?? defaultBadge();

  const emptyStateMessage = () => {
    if (props.loading) return props.loadingLabel ?? "Fetching options";
    return query() ? (props.emptyFilteredLabel ?? "No matching options") : (props.emptyLabel ?? "No options");
  };

  const layer = createPopupLayer({
    open,
    onOpenChange: (next) => {
      setOpen(next);
      if (!next) setQuery("");
    },
    getAnchor: () => triggerRef,
    getPopup: () => popupRef,
    minWidth: POPUP_MIN_WIDTH,
    maxHeight: POPUP_MAX_HEIGHT,
  });

  const handleSelect = async (next: string) => {
    if (next === props.value) {
      setOpen(false);
      queueMicrotask(() => triggerRef?.focus());
      return;
    }
    setBusy(true);
    try {
      await props.onChange(next);
    } finally {
      setBusy(false);
      setOpen(false);
      queueMicrotask(() => triggerRef?.focus());
    }
  };

  const nav = createListboxNav<BadgeSelectOption>({
    items: filtered,
    idPrefix: uid,
    onSelect: (opt) => void handleSelect(opt.value),
  });

  const typeahead = createTypeahead({
    getLabels: () => filtered().map((o) => o.label),
    getStartIndex: () => Math.max(0, nav.activeIndex()),
    onMatch: (idx) => nav.setActiveIndex(idx),
  });

  createEffect(() => {
    if (!open()) return;
    setQuery("");
    const curIdx = props.options.findIndex((o) => o.value === props.value);
    if (curIdx >= 0) nav.setActiveIndex(curIdx);
    else nav.reset();
    queueMicrotask(() => {
      if (showSearch()) searchRef?.focus();
      else listboxRef?.focus();
    });
  });

  const currentLabel = () =>
    props.options.find((o) => o.value === props.value)?.label ?? props.value;

  return (
    <div class="relative inline-block" data-state={layer.stateAttr()}>
      <button
        ref={triggerRef}
        type="button"
        data-testid={props.testId}
        data-state={layer.stateAttr()}
        aria-haspopup="listbox"
        aria-expanded={open()}
        disabled={props.disabled || busy()}
        onClick={() => !props.disabled && setOpen((o) => !o)}
        class={
          props.renderBadge
            ? `inline-flex items-center rounded-md cursor-pointer transition-colors hover:ring-1 hover:ring-[color-mix(in_srgb,var(--ks-accent,#fbbf24)_40%,transparent)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--ks-accent,#fbbf24)] ${
                props.disabled ? "cursor-not-allowed opacity-60" : ""
              }`
            : `text-xs font-medium px-1.5 py-0.5 rounded cursor-pointer transition-colors hover:ring-1 hover:ring-[color-mix(in_srgb,var(--ks-accent,#fbbf24)_40%,transparent)] ${badgeClass()} ${
                props.disabled ? "cursor-not-allowed opacity-60" : ""
              }`
        }
        title={props.disabled ? "" : (props.title ?? "Click to change")}
      >
        {props.renderBadge
          ? props.renderBadge({ value: props.value, label: currentLabel(), busy: busy() })
          : busy()
            ? "…"
            : currentLabel()}
      </button>
      <Show when={open()}>
        <Portal mount={layer.mount()}>
          <div
            ref={(el) => {
              popupRef = el;
              layer.bindPopup(el);
            }}
            data-state={layer.stateAttr()}
            class="z-[100] rounded-md border border-[var(--ks-border-strong,#3f3f46)] bg-[color-mix(in_srgb,var(--ks-surface-raised,#1a1a1a)_95%,transparent)] backdrop-blur shadow-xl overflow-hidden flex flex-col"
            style={layer.style()}
          >
            <Show when={showSearch()}>
              <div class="px-2 py-1.5 border-b border-[var(--ks-border,rgba(39,39,42,0.5))]">
                <input
                  ref={searchRef}
                  type="text"
                  role="combobox"
                  aria-expanded={open()}
                  aria-controls={listboxId}
                  aria-activedescendant={nav.activeDescendantId()}
                  aria-autocomplete="list"
                  aria-label={props.searchPlaceholder ?? "Search options"}
                  value={query()}
                  onInput={(e) => setQuery(e.currentTarget.value)}
                  onKeyDown={(e) => {
                    nav.onKeyDown(e);
                  }}
                  placeholder={props.searchPlaceholder ?? "Search…"}
                  class="w-full px-2 py-1 text-xs bg-[var(--ks-surface-sunken,#141414)] border border-[var(--ks-border,rgba(39,39,42,0.5))] rounded text-[var(--ks-fg,#ffffff)] placeholder:text-[var(--ks-input-placeholder,#71717a)] focus:outline-none focus:border-[color-mix(in_srgb,var(--ks-accent,#fbbf24)_50%,transparent)]"
                />
              </div>
            </Show>
            <div
              ref={listboxRef}
              id={listboxId}
              role="listbox"
              tabIndex={showSearch() ? undefined : -1}
              aria-label={props.title ?? "Options"}
              aria-activedescendant={showSearch() ? undefined : nav.activeDescendantId()}
              onKeyDown={(e) => {
                if (showSearch()) return;
                if (e.key === "Tab") {
                  setOpen(false);
                  return;
                }
                if (nav.onKeyDown(e)) return;
                typeahead.onKeyDown(e);
              }}
              class="flex-1 overflow-y-auto focus:outline-none"
            >
              <Show
                when={!props.loading && filtered().length > 0}
                fallback={<div class="px-3 py-2 text-xs text-[var(--ks-fg-subtle,#71717a)]">{emptyStateMessage()}</div>}
              >
                <For each={filtered()}>
                  {(opt, i) => {
                    const isSelected = () => opt.value === props.value;
                    const isHighlighted = () => nav.isHighlighted(i());
                    return (
                      <button
                        type="button"
                        id={nav.optionId(i())}
                        tabIndex={-1}
                        role="option"
                        aria-selected={isSelected()}
                        data-highlighted={isHighlighted() ? "" : undefined}
                        onMouseEnter={() => nav.setActiveIndex(i())}
                        onClick={() => handleSelect(opt.value)}
                        class={`w-full text-left px-3 py-2 text-xs transition-colors flex items-center justify-between gap-2 ${
                          isHighlighted()
                            ? "bg-[color-mix(in_srgb,var(--ks-accent,#fbbf24)_15%,transparent)]"
                            : "hover:bg-[color-mix(in_srgb,var(--ks-accent,#fbbf24)_10%,transparent)]"
                        } ${isSelected() ? "text-[var(--ks-accent,#fbbf24)]" : "text-[var(--ks-fg,#ffffff)]"}`}
                      >
                        <span class="flex flex-col">
                          <span class="font-medium">{opt.label}</span>
                          <Show when={opt.description}>
                            <span class="text-[10px] text-[var(--ks-fg-subtle,#71717a)]">{opt.description}</span>
                          </Show>
                        </span>
                        <Show when={isSelected()}>
                          <span class="text-[var(--ks-accent,#fbbf24)]" aria-hidden="true">✓</span>
                        </Show>
                      </button>
                    );
                  }}
                </For>
              </Show>
            </div>
          </div>
        </Portal>
      </Show>
    </div>
  );
}
