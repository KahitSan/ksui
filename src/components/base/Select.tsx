import {
  createEffect,
  createMemo,
  createSignal,
  createUniqueId,
  For,
  on,
  Show,
  untrack,
  type JSX,
} from "solid-js";
import { Portal } from "solid-js/web";
import { createListboxNav } from "../../behaviors/listbox-nav";
import { createPopupLayer } from "../../behaviors/popup-layer";
import { createTypeahead } from "../../behaviors/typeahead";
import Check from "../../icons/check";
import ChevronDown from "../../icons/chevron-down";
import X from "../../icons/x";
import { injectCSS } from "../../utils/inject-css";
import { filterSelectOptions } from "../../utils/select-options";

const STYLE_ID = "ksui-select-style";

const CSS = `
.ksui-select-wrap{position:relative;display:inline-flex;align-items:center;min-width:0;max-width:100%;}
.ksui-select-wrap[data-full-width="true"]{display:flex;width:100%;}
.ksui-select-trigger{display:inline-flex;align-items:center;justify-content:space-between;gap:0.5rem;width:100%;min-width:0;height:2.25rem;padding:0 0.75rem;border-radius:var(--ks-radius,0.5rem);border:1px solid var(--ks-input-border,#3f3f46);background:var(--ks-input-bg,#18181b);color:var(--ks-fg,#ffffff);font-size:0.875rem;line-height:1.25rem;font-family:inherit;cursor:pointer;transition:border-color 150ms ease,background-color 150ms ease,color 150ms ease;}
.ksui-select-trigger[data-size="sm"]{height:2.125rem;padding:0 0.625rem;font-size:0.75rem;line-height:1rem;border-radius:0.375rem;}
.ksui-select-trigger[data-variant="filter"]{border-color:var(--ks-border,rgba(39,39,42,0.5));}
.ksui-select-trigger[data-variant="filter"][data-has-value="true"]{border-color:var(--ks-primary,#c9a961);background:color-mix(in srgb, var(--ks-primary, #c9a961) 10%, transparent);}
.ksui-select-trigger:hover:not(:disabled){border-color:var(--ks-primary,#c9a961);}
.ksui-select-trigger:focus-visible{outline:none;border-color:var(--ks-input-border-focus,#c9a961);box-shadow:0 0 0 2px color-mix(in srgb, var(--ks-focus-ring, #c9a961) 25%, transparent);}
.ksui-select-trigger:disabled{cursor:not-allowed;opacity:0.55;background:var(--ks-input-disabled-bg,#0f0f0f);}
.ksui-select-trigger[data-has-clear="true"]{border-top-right-radius:0;border-bottom-right-radius:0;}
.ksui-select-label{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:left;}
.ksui-select-placeholder{color:var(--ks-input-placeholder,#71717a);}
.ksui-select-chevron{flex-shrink:0;display:inline-flex;align-items:center;justify-content:center;color:var(--ks-fg-muted,#a1a1aa);border:0;background:transparent;transition:transform 150ms ease;}
.ksui-select-trigger[data-state="open"] .ksui-select-chevron{transform:rotate(180deg);}
.ksui-select-clear{display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;width:2rem;height:2.25rem;padding:0;border:1px solid var(--ks-input-border,#3f3f46);border-left:0;border-radius:0 var(--ks-radius,0.5rem) var(--ks-radius,0.5rem) 0;background:var(--ks-input-bg,#18181b);color:var(--ks-fg-muted,#a1a1aa);cursor:pointer;transition:color 150ms ease,border-color 150ms ease,background-color 150ms ease;}
.ksui-select-clear[data-size="sm"]{height:2.125rem;border-radius:0 0.375rem 0.375rem 0;}
.ksui-select-clear[data-variant="filter"]{border-color:var(--ks-primary,#c9a961);background:color-mix(in srgb, var(--ks-primary, #c9a961) 10%, transparent);}
.ksui-select-clear:hover{color:var(--ks-fg,#ffffff);}
.ksui-select-clear:focus-visible{outline:none;box-shadow:0 0 0 2px color-mix(in srgb, var(--ks-focus-ring, #c9a961) 25%, transparent);}
.ksui-select-backdrop{position:fixed;inset:0;z-index:99;background:var(--ks-overlay,rgba(0,0,0,0.7));backdrop-filter:blur(2px);}
.ksui-select-popup{z-index:100;display:flex;flex-direction:column;overflow:hidden;border-radius:var(--ks-radius,0.5rem);border:1px solid var(--ks-border-strong,#3f3f46);background:var(--ks-overlay-surface,#18181b);color:var(--ks-fg,#ffffff);box-shadow:var(--ks-shadow-lg,0 12px 32px rgba(0,0,0,0.6));}
.ksui-select-search-wrap{padding:0.5rem;border-bottom:1px solid var(--ks-border,rgba(39,39,42,0.5));}
.ksui-select-search{width:100%;box-sizing:border-box;height:2rem;padding:0 0.625rem;border-radius:0.375rem;border:1px solid var(--ks-input-border,#3f3f46);background:var(--ks-surface-sunken,#141414);color:var(--ks-fg,#ffffff);font-size:0.8125rem;outline:none;font-family:inherit;}
.ksui-select-search::placeholder{color:var(--ks-input-placeholder,#71717a);}
.ksui-select-search:focus{border-color:var(--ks-input-border-focus,#c9a961);}
.ksui-select-list{flex:1 1 auto;overflow-y:auto;padding:0.25rem;outline:none;}
.ksui-select-option{display:flex;align-items:center;justify-content:space-between;gap:0.5rem;width:100%;padding:0.4375rem 0.625rem;border:0;border-radius:0.375rem;background:transparent;color:var(--ks-fg,#ffffff);font-size:0.8125rem;line-height:1.25rem;text-align:left;cursor:pointer;font-family:inherit;transition:background-color 120ms ease,color 120ms ease;}
.ksui-select-option:disabled{cursor:not-allowed;opacity:0.45;}
.ksui-select-option[data-highlighted]{background:color-mix(in srgb, var(--ks-primary, #c9a961) 14%, transparent);}
.ksui-select-option:hover:not(:disabled){background:color-mix(in srgb, var(--ks-primary, #c9a961) 10%, transparent);}
.ksui-select-option[aria-selected="true"]{color:var(--ks-primary,#c9a961);font-weight:500;}
.ksui-select-option-body{display:flex;flex-direction:column;min-width:0;}
.ksui-select-option-label{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.ksui-select-option-desc{font-size:0.6875rem;line-height:1rem;color:var(--ks-fg-subtle,#71717a);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.ksui-select-check{flex-shrink:0;display:inline-flex;align-items:center;justify-content:center;color:var(--ks-primary,#c9a961);border:0;background:transparent;}
.ksui-select-empty{padding:0.75rem 0.625rem;text-align:center;font-size:0.75rem;color:var(--ks-fg-subtle,#71717a);}
`;

function ensureStyle(): void {
  injectCSS(STYLE_ID, CSS);
}

export interface SelectOption {
  value: string;
  label: string;
  description?: string;
  disabled?: boolean;
}

export interface SelectProps {
  /** Currently selected option value. Empty string or undefined means unset. */
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  /** Accessible name for the trigger and listbox. */
  ariaLabel?: string;
  /** Show an inline search input inside the dropdown popup. */
  searchable?: boolean;
  searchPlaceholder?: string;
  /** Show a sibling clear button when a value is selected. */
  clearable?: boolean;
  /** Render a subtle dimmed backdrop behind the open popup. */
  dimBackdrop?: boolean;
  /** Control height preset. Default `"md"`. */
  size?: "sm" | "md";
  /** Stretch to fill parent width. */
  fullWidth?: boolean;
  disabled?: boolean;
  emptyLabel?: string;
  noMatchLabel?: string;
  class?: string;
  triggerClass?: string;
  testId?: string;
  /** Minimum popup width in px. Default 160. */
  minWidth?: number;
  /** Maximum popup height in px. Default 280. */
  maxHeight?: number;
  /** Visual styling variant (`"default"` or `"filter"`). */
  variant?: "default" | "filter";
}

function SelectBase(props: SelectProps): JSX.Element {
  ensureStyle();

  const uid = createUniqueId();
  const listboxId = `${uid}-listbox`;
  const [open, setOpen] = createSignal(false);
  const [query, setQuery] = createSignal("");
  let triggerRef: HTMLButtonElement | undefined;
  let popupRef: HTMLDivElement | undefined;
  let searchRef: HTMLInputElement | undefined;
  let listboxRef: HTMLDivElement | undefined;

  const filtered = createMemo(() => filterSelectOptions(props.options, query()));

  const selectedOption = createMemo(() =>
    props.options.find((o) => o.value === props.value),
  );

  const showClear = () => Boolean(props.clearable && props.value && !props.disabled);

  const layer = createPopupLayer({
    open,
    onOpenChange: (next) => {
      setOpen(next);
      if (!next) setQuery("");
    },
    getAnchor: () => triggerRef,
    getPopup: () => popupRef,
    minWidth: untrack(() => props.minWidth ?? 160),
    maxHeight: untrack(() => props.maxHeight ?? 280),
  });

  const selectValue = (next: string) => {
    props.onChange(next);
    setOpen(false);
    setQuery("");
    queueMicrotask(() => triggerRef?.focus());
  };

  const nav = createListboxNav<SelectOption>({
    items: filtered,
    idPrefix: uid,
    isDisabled: (opt) => Boolean(opt.disabled),
    onSelect: (opt) => selectValue(opt.value),
  });

  const typeahead = createTypeahead({
    getLabels: () => filtered().map((o) => o.label),
    getStartIndex: () => Math.max(0, nav.activeIndex()),
    onMatch: (idx) => nav.setActiveIndex(idx),
  });

  createEffect(
    on(open, (isOpen) => {
      if (!isOpen) return;
      untrack(() => {
        setQuery("");
        const idx = props.options.findIndex((o) => o.value === props.value);
        if (idx >= 0) nav.setActiveIndex(idx);
        else nav.reset();
        queueMicrotask(() => {
          if (props.searchable) searchRef?.focus();
          else listboxRef?.focus();
        });
      });
    }),
  );

  const emptyMessage = () => {
    if (query().trim()) return props.noMatchLabel ?? "No matching options";
    return props.emptyLabel ?? "No options available";
  };

  return (
    <div
      class={`ksui-select-wrap ${props.class ?? ""}`.trim()}
      data-full-width={props.fullWidth ? "true" : undefined}
      data-state={layer.stateAttr()}
    >
      <button
        ref={triggerRef}
        type="button"
        role={props.searchable ? undefined : "combobox"}
        data-testid={props.testId}
        data-state={layer.stateAttr()}
        data-size={props.size ?? "md"}
        data-variant={props.variant ?? "default"}
        data-has-value={props.value ? "true" : undefined}
        data-has-clear={showClear() ? "true" : undefined}
        aria-haspopup="listbox"
        aria-expanded={open()}
        aria-controls={open() ? listboxId : undefined}
        aria-label={props.ariaLabel ?? props.placeholder ?? "Select option"}
        disabled={props.disabled}
        onClick={() => !props.disabled && setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (props.disabled) return;
          if (!open() && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
            e.preventDefault();
            setOpen(true);
          }
        }}
        class={`ksui-select-trigger ${props.triggerClass ?? ""}`.trim()}
      >
        <span
          class={`ksui-select-label ${selectedOption() ? "" : "ksui-select-placeholder"}`.trim()}
        >
          {selectedOption()?.label ?? props.placeholder ?? "Select..."}
        </span>
        <span class="ksui-select-chevron" aria-hidden="true">
          <ChevronDown size={14} aria-hidden="true" />
        </span>
      </button>

      <Show when={showClear()}>
        <button
          type="button"
          class="ksui-select-clear"
          data-size={props.size ?? "md"}
          data-variant={props.variant ?? "default"}
          aria-label={`Clear ${props.ariaLabel ?? "selection"}`}
          onClick={(e) => {
            e.stopPropagation();
            props.onChange("");
            triggerRef?.focus();
          }}
        >
          <X size={12} aria-hidden="true" />
        </button>
      </Show>

      <Show when={open()}>
        <Portal mount={layer.mount()}>
          <Show when={props.dimBackdrop}>
            <div
              class="ksui-select-backdrop"
              data-testid={props.testId ? `${props.testId}-backdrop` : "select-backdrop"}
              aria-hidden="true"
              onClick={() => setOpen(false)}
            />
          </Show>
          <div
            ref={(el) => {
              popupRef = el;
              layer.bindPopup(el);
            }}
            data-state={layer.stateAttr()}
            class="ksui-select-popup"
            style={layer.style()}
          >
            <Show when={props.searchable}>
              <div class="ksui-select-search-wrap">
                <input
                  ref={searchRef}
                  type="text"
                  role="combobox"
                  aria-expanded={open()}
                  aria-controls={listboxId}
                  aria-activedescendant={nav.activeDescendantId()}
                  aria-autocomplete="list"
                  aria-label={props.searchPlaceholder ?? `Search ${props.ariaLabel ?? "options"}`}
                  placeholder={props.searchPlaceholder ?? "Search..."}
                  value={query()}
                  onInput={(e) => {
                    setQuery(e.currentTarget.value);
                    nav.reset();
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Tab") {
                      setOpen(false);
                      return;
                    }
                    nav.onKeyDown(e);
                  }}
                  class="ksui-select-search"
                />
              </div>
            </Show>
            <div
              ref={listboxRef}
              id={listboxId}
              role="listbox"
              tabIndex={props.searchable ? undefined : -1}
              aria-label={props.ariaLabel ?? "Options"}
              aria-activedescendant={props.searchable ? undefined : nav.activeDescendantId()}
              onKeyDown={(e) => {
                if (props.searchable) return;
                if (e.key === "Tab") {
                  setOpen(false);
                  return;
                }
                if (nav.onKeyDown(e)) return;
                typeahead.onKeyDown(e);
              }}
              class="ksui-select-list"
            >
              <Show
                when={filtered().length > 0}
                fallback={<div class="ksui-select-empty">{emptyMessage()}</div>}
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
                        disabled={opt.disabled}
                        data-highlighted={isHighlighted() ? "" : undefined}
                        onMouseEnter={() => {
                          if (!opt.disabled) nav.setActiveIndex(i());
                        }}
                        onClick={() => {
                          if (!opt.disabled) selectValue(opt.value);
                        }}
                        class="ksui-select-option"
                      >
                        <span class="ksui-select-option-body">
                          <span class="ksui-select-option-label">{opt.label}</span>
                          <Show when={opt.description}>
                            <span class="ksui-select-option-desc">{opt.description}</span>
                          </Show>
                        </span>
                        <Show when={isSelected()}>
                          <span class="ksui-select-check" aria-hidden="true">
                            <Check size={14} stroke-width={2.5} aria-hidden="true" />
                          </span>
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

/**
 * Accessible themed dropdown built on `createPopupLayer`, `createListboxNav`, and `createTypeahead`.
 */
export function Select(props: SelectProps): JSX.Element {
  return <SelectBase {...props} />;
}

export type FilterSelectProps = Omit<SelectProps, "variant">;

/**
 * Compact filter-bar preset of `Select` with search and clear enabled by default.
 */
export function FilterSelect(props: FilterSelectProps): JSX.Element {
  return (
    <SelectBase
      {...props}
      size={props.size ?? "sm"}
      searchable={props.searchable ?? true}
      clearable={props.clearable ?? true}
      dimBackdrop={props.dimBackdrop ?? true}
      variant="filter"
    />
  );
}
