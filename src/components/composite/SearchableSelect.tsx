import { createEffect, createMemo, createSignal, createUniqueId, For, Show, type JSX } from "solid-js";
import { Portal } from "solid-js/web";
import { createListboxNav } from "../../behaviors/listbox-nav";
import { createPopupLayer } from "../../behaviors/popup-layer";
import ChevronsUpDown from "../../icons/chevrons-up-down";
import X from "../../icons/x";

export interface SearchableOption {
  value: string | number;
  label: string;
  description?: string;
}

export interface SearchableSelectProps {
  value: string | number | null | undefined;
  options: SearchableOption[];
  onChange: (next: SearchableOption | null) => void | Promise<void>;
  placeholder?: string;
  searchPlaceholder?: string;
  disabled?: boolean;
  loading?: boolean;
  allowClear?: boolean;
  wrapperClass?: string;
  triggerClass?: string;
  triggerTestId?: string;
  triggerLabelClass?: string;
  emptyLabel?: string;
  noMatchLabel?: string;
}

const POPUP_MIN_WIDTH = 240;
const POPUP_MAX_HEIGHT = 320;
const POPUP_FLIP_THRESHOLD = 200;

export default function SearchableSelect(props: SearchableSelectProps): JSX.Element {
  const uid = createUniqueId();
  const listboxId = `${uid}-listbox`;
  const [open, setOpen] = createSignal(false);
  const [query, setQuery] = createSignal("");
  const [busy, setBusy] = createSignal(false);
  let triggerRef: HTMLButtonElement | undefined;
  let popupRef: HTMLDivElement | undefined;
  let inputRef: HTMLInputElement | undefined;

  const currentLabel = () => {
    if (props.value == null || props.value === "") return undefined;
    return props.options.find((o) => String(o.value) === String(props.value))?.label;
  };

  const filtered = createMemo(() => {
    const q = query().trim().toLowerCase();
    if (!q) return props.options;
    return props.options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) || (o.description?.toLowerCase().includes(q) ?? false),
    );
  });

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
    flipThreshold: POPUP_FLIP_THRESHOLD,
  });

  const select = async (opt: SearchableOption | null) => {
    setBusy(true);
    try {
      await props.onChange(opt);
    } finally {
      setBusy(false);
      setOpen(false);
      setQuery("");
      queueMicrotask(() => triggerRef?.focus());
    }
  };

  const nav = createListboxNav<SearchableOption>({
    items: filtered,
    idPrefix: uid,
    onSelect: (opt) => void select(opt),
  });

  createEffect(() => {
    if (!open()) return;
    nav.reset();
    queueMicrotask(() => inputRef?.focus());
  });

  const emptyStateLabel = () => {
    if (props.loading) return "Loading…";
    if (query()) return props.noMatchLabel ?? "No matches";
    return props.emptyLabel ?? "No options";
  };

  return (
    <div class={props.wrapperClass ?? "relative inline-block"} data-state={layer.stateAttr()}>
      <button
        ref={triggerRef}
        type="button"
        data-testid={props.triggerTestId}
        data-state={layer.stateAttr()}
        aria-haspopup="listbox"
        aria-expanded={open()}
        disabled={props.disabled || busy()}
        onClick={() => !props.disabled && setOpen((o) => !o)}
        class={
          props.triggerClass ??
          "inline-flex items-center gap-1.5 text-xs text-[var(--ks-fg,#ffffff)] bg-[color-mix(in_srgb,var(--ks-border,rgba(39,39,42,0.5))_60%,transparent)] hover:bg-[var(--ks-surface-raised,#1a1a1a)] border border-[color-mix(in_srgb,var(--ks-border-strong,#3f3f46)_60%,transparent)] rounded px-2 py-1 cursor-pointer transition-colors"
        }
        classList={{ "cursor-not-allowed opacity-60": props.disabled }}
        title={props.disabled ? undefined : "Click to select"}
      >
        <span class={props.triggerLabelClass ?? "truncate max-w-[180px]"}>
          {busy()
            ? "…"
            : (currentLabel() ?? (
                <span class="text-[var(--ks-fg-subtle,#71717a)] italic">{props.placeholder ?? "Select…"}</span>
              ))}
        </span>
        <ChevronsUpDown size={12} class="text-[var(--ks-fg-subtle,#71717a)] shrink-0" />
      </button>
      <Show when={open()}>
        <Portal mount={layer.mount()}>
          <div
            ref={(el) => {
              popupRef = el;
              layer.bindPopup(el);
            }}
            data-state={layer.stateAttr()}
            class="z-[10000] rounded-md border border-[var(--ks-input-border,#3f3f46)] bg-[color-mix(in_srgb,var(--ks-overlay-surface,#18181b)_95%,transparent)] backdrop-blur shadow-xl overflow-hidden flex flex-col"
            style={layer.style()}
          >
            <div class="px-2 py-1.5 border-b border-[var(--ks-border-strong,#3f3f46)]">
              <input
                ref={inputRef}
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
                class="w-full px-2 py-1 text-xs bg-[var(--ks-bg,#0a0a0a)] border border-[var(--ks-border-strong,#3f3f46)] rounded text-[var(--ks-fg,#ffffff)] placeholder:text-[var(--ks-input-placeholder,#71717a)] focus:outline-none focus:border-[color-mix(in_srgb,var(--ks-focus-ring,#c9a961)_50%,transparent)]"
              />
            </div>
            <div class="flex-1 overflow-y-auto">
              <div
                id={listboxId}
                role="listbox"
                aria-label={props.placeholder ?? "Options"}
              >
                <Show
                  when={!props.loading && filtered().length > 0}
                  fallback={
                    <div class="px-3 py-3 text-xs text-[var(--ks-fg-subtle,#71717a)] text-center">{emptyStateLabel()}</div>
                  }
                >
                  <For each={filtered()}>
                    {(opt, i) => {
                      const selected = () => String(opt.value) === String(props.value ?? "");
                      const highlighted = () => nav.isHighlighted(i());
                      return (
                        <button
                          type="button"
                          id={nav.optionId(i())}
                          tabIndex={-1}
                          role="option"
                          aria-selected={selected()}
                          data-highlighted={highlighted() ? "" : undefined}
                          onMouseEnter={() => nav.setActiveIndex(i())}
                          onClick={() => select(opt)}
                          class={`w-full text-left px-3 py-2 text-xs transition-colors flex items-center justify-between gap-2 ${
                            highlighted()
                              ? "bg-[color-mix(in_srgb,var(--ks-primary,#c9a961)_15%,transparent)]"
                              : "hover:bg-[color-mix(in_srgb,var(--ks-primary,#c9a961)_10%,transparent)]"
                          }`}
                          classList={{
                            "text-[var(--ks-accent,#fbbf24)]": selected(),
                            "text-[var(--ks-fg,#ffffff)]": !selected(),
                          }}
                        >
                          <span class="flex flex-col min-w-0">
                            <span class="font-medium truncate">{opt.label}</span>
                            <Show when={opt.description}>
                              <span class="text-[10px] text-[var(--ks-fg-subtle,#71717a)] truncate">
                                {opt.description}
                              </span>
                            </Show>
                          </span>
                          <Show when={selected()}>
                            <span class="text-[var(--ks-accent,#fbbf24)] shrink-0">✓</span>
                          </Show>
                        </button>
                      );
                    }}
                  </For>
                </Show>
              </div>
            </div>
            <Show when={props.allowClear && props.value != null && props.value !== ""}>
              <div class="border-t border-[var(--ks-border-strong,#3f3f46)]">
                <button
                  type="button"
                  onClick={() => select(null)}
                  class="w-full text-left px-3 py-2 text-xs text-[var(--ks-danger-fg,#f87171)] hover:bg-[color-mix(in_srgb,var(--ks-danger,#ef4444)_10%,transparent)] transition-colors flex items-center gap-2"
                >
                  <X size={12} />
                  <span>Clear selection</span>
                </button>
              </div>
            </Show>
          </div>
        </Portal>
      </Show>
    </div>
  );
}
