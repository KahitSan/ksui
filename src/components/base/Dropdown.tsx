import {
  createEffect,
  createSignal,
  createUniqueId,
  For,
  onCleanup,
  Show,
  type Component,
  type JSX,
  untrack,
} from "solid-js";
import { Dynamic } from "solid-js/web";
import { createListboxNav } from "../../behaviors/listbox-nav";
import { createTypeahead } from "../../behaviors/typeahead";
import ChevronDown from "../../icons/chevron-down";

/** A owned icons icon component (or any component taking size/class). */
type IconComponent = Component<{ size?: number; class?: string }>;

/** The status of a dropdown item, used to render a small leading colored dot
 *  when no explicit icon is supplied. Domain-free: the caller maps its own
 *  enum onto one of these three presentational states. */
export type DropdownItemStatus = "open" | "closed" | "neutral";

export interface DropdownItem {
  /** Stable identity, matched against the selected `value`. */
  id: string;
  /** Primary text shown for the item and on the trigger when selected. */
  label: string;
  /** Optional secondary line under the label. */
  description?: string;
  /** Arbitrary payload handed back to `onSelect` unchanged. */
  value?: unknown;
  /** Optional leading icon. Takes precedence over the status dot. */
  icon?: IconComponent;
  /** Optional pill rendered beside the label. */
  badge?: string;
  /** When true the item is dimmed and not selectable. */
  disabled?: boolean;
  /** When no `icon` is set, renders a small colored status dot. */
  status?: DropdownItemStatus;
}

export interface DropdownProps {
  /** The selectable options, top to bottom. */
  items: DropdownItem[];
  /** The currently selected item's `id`. Uncontrolled fallback selects the first item. */
  value?: string;
  /** Trigger text when nothing is selected. */
  placeholder?: string;
  /** Optional leading icon on the trigger button. */
  icon?: IconComponent;
  /** Minimum width of the trigger/menu (any CSS length). Defaults to 280px. */
  minWidth?: string;
  /** Disables the whole control. */
  disabled?: boolean;
  /** Called with the chosen item when an option is selected. */
  onSelect?: (item: DropdownItem) => void;
  /** Extra classes on the outer container. */
  class?: string;
}

function statusColor(status?: DropdownItemStatus): string {
  switch (status) {
    case "open":
      return "var(--ks-success, #10b981)";
    case "closed":
      return "var(--ks-fg-muted, #a1a1aa)";
    default:
      return "var(--ks-fg-muted, #a1a1aa)";
  }
}

export default function Dropdown(props: DropdownProps): JSX.Element {
  const uid = createUniqueId();
  const listboxId = `${uid}-listbox`;
  const [isOpen, setIsOpen] = createSignal(false);
  const [selectedItem, setSelectedItem] = createSignal<DropdownItem | undefined>(
    untrack(() => props.items.find((item) => item.id === props.value)),
  );
  let containerRef: HTMLDivElement | undefined;
  let triggerRef: HTMLButtonElement | undefined;
  let listboxRef: HTMLDivElement | undefined;

  const currentSelection = () =>
    selectedItem() ?? props.items.find((i) => i.id === props.value) ?? props.items[0];

  const handleSelect = (item: DropdownItem) => {
    if (item.disabled) return;
    setSelectedItem(item);
    setIsOpen(false);
    props.onSelect?.(item);
    queueMicrotask(() => triggerRef?.focus());
  };

  const nav = createListboxNav<DropdownItem>({
    items: () => props.items,
    idPrefix: uid,
    isDisabled: (item) => Boolean(item.disabled),
    onSelect: handleSelect,
  });

  const typeahead = createTypeahead({
    getLabels: () => props.items.map((i) => i.label),
    getStartIndex: () => Math.max(0, nav.activeIndex()),
    isDisabled: (idx) => Boolean(props.items[idx]?.disabled),
    onMatch: (idx) => nav.setActiveIndex(idx),
  });

  const openMenu = () => {
    if (props.disabled) return;
    const sel = currentSelection();
    const selIdx = sel ? props.items.findIndex((i) => i.id === sel.id && !i.disabled) : -1;
    if (selIdx >= 0) nav.setActiveIndex(selIdx);
    else nav.reset();
    setIsOpen(true);
    queueMicrotask(() => listboxRef?.focus());
  };

  createEffect(() => {
    if (!isOpen()) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (target && containerRef?.contains(target)) return;
      setIsOpen(false);
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      setIsOpen(false);
      queueMicrotask(() => triggerRef?.focus());
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onEsc, true);
    onCleanup(() => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onEsc, true);
    });
  });

  const stateAttr = (): "open" | "closed" => (isOpen() ? "open" : "closed");

  return (
    <div
      ref={containerRef}
      class={`relative inline-block ${props.class ?? ""}`}
      data-dropdown-container
      data-state={stateAttr()}
    >
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={isOpen()}
        aria-controls={isOpen() ? listboxId : undefined}
        data-state={stateAttr()}
        onClick={() => (isOpen() ? setIsOpen(false) : openMenu())}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            openMenu();
          }
        }}
        disabled={props.disabled}
        class={`flex items-center gap-3 px-4 py-3 bg-[color-mix(in_srgb,var(--ks-surface,#0f0f0f)_50%,transparent)] border border-[var(--ks-border,rgba(39,39,42,0.5))] rounded-lg hover:bg-[color-mix(in_srgb,var(--ks-surface,#0f0f0f)_70%,transparent)] transition-all backdrop-blur-sm select-none ${
          props.disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"
        }`}
        style={{ "min-width": props.minWidth ?? "280px" }}
      >
        <Show when={props.icon}>
          {(Icon) => <Dynamic component={Icon()} size={18} class="text-[var(--ks-accent,#fbbf24)]" />}
        </Show>
        <div class="flex-1 text-left">
          <div class="font-semibold text-[var(--ks-fg,#ffffff)]">
            {currentSelection()?.label ?? props.placeholder ?? "Select an option"}
          </div>
          <Show when={currentSelection()?.description}>
            <div class="text-xs text-[var(--ks-fg-muted,#a1a1aa)]">{currentSelection()?.description}</div>
          </Show>
        </div>
        <ChevronDown
          size={18}
          class={`text-[var(--ks-fg-muted,#a1a1aa)] transition-transform ${isOpen() ? "rotate-180" : ""}`}
        />
      </button>

      <Show when={isOpen()}>
        <div
          ref={listboxRef}
          id={listboxId}
          role="listbox"
          tabIndex={-1}
          aria-label={props.placeholder ?? "Options"}
          aria-activedescendant={nav.activeDescendantId()}
          data-state={stateAttr()}
          onKeyDown={(e) => {
            if (e.key === "Tab") {
              setIsOpen(false);
              return;
            }
            if (nav.onKeyDown(e)) return;
            typeahead.onKeyDown(e);
          }}
          class="absolute top-full left-0 mt-2 w-full bg-[color-mix(in_srgb,var(--ks-surface,#0f0f0f)_95%,transparent)] border border-[var(--ks-border,rgba(39,39,42,0.5))] rounded-lg backdrop-blur-xl z-50 shadow-xl select-none focus:outline-none"
        >
          <For each={props.items}>
            {(item, i) => {
              const isSelected = () => currentSelection()?.id === item.id;
              const isHighlighted = () => nav.isHighlighted(i());
              return (
                <button
                  type="button"
                  id={nav.optionId(i())}
                  tabIndex={-1}
                  role="option"
                  aria-selected={isSelected()}
                  aria-disabled={item.disabled || undefined}
                  data-highlighted={isHighlighted() ? "" : undefined}
                  onMouseEnter={() => !item.disabled && nav.setActiveIndex(i())}
                  onClick={() => handleSelect(item)}
                  disabled={item.disabled}
                  class={`w-full px-4 py-3 flex items-center gap-3 transition-all first:rounded-t-lg last:rounded-b-lg select-none ${
                    isHighlighted()
                      ? "bg-[color-mix(in_srgb,var(--ks-surface-raised,#1a1a1a)_60%,transparent)]"
                      : isSelected()
                        ? "bg-[color-mix(in_srgb,var(--ks-surface-raised,#1a1a1a)_30%,transparent)]"
                        : "hover:bg-[color-mix(in_srgb,var(--ks-surface-raised,#1a1a1a)_50%,transparent)]"
                  } ${item.disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
                >
                  <div class="flex items-center gap-2 flex-shrink-0">
                    <Show
                      when={item.icon}
                      fallback={
                        <Show when={item.status}>
                          <div
                            class="w-2 h-2 rounded-full flex-shrink-0"
                            style={{ background: statusColor(item.status) }}
                          />
                        </Show>
                      }
                    >
                      {(Icon) => <Dynamic component={Icon()} size={16} class="text-[var(--ks-accent,#fbbf24)]" />}
                    </Show>
                  </div>
                  <div class="flex-1 text-left min-w-0">
                    <div class="font-medium text-[var(--ks-fg,#ffffff)] flex items-center gap-2">
                      {item.label}
                      <Show when={item.badge}>
                        <span class="px-2 py-0.5 text-xs font-medium bg-[color-mix(in_srgb,var(--ks-surface-sunken,#141414)_50%,transparent)] text-[var(--ks-fg-muted,#a1a1aa)] rounded flex-shrink-0">
                          {item.badge}
                        </span>
                      </Show>
                    </div>
                    <Show when={item.description}>
                      <div class="text-xs text-[var(--ks-fg-muted,#a1a1aa)] truncate">{item.description}</div>
                    </Show>
                  </div>
                </button>
              );
            }}
          </For>
        </div>
      </Show>
    </div>
  );
}
