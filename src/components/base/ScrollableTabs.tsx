import {
  createEffect,
  createMemo,
  createSignal,
  For,
  onCleanup,
  onMount,
  Show,
  type JSX,
} from "solid-js";
import { createRovingFocus } from "../../behaviors/roving-focus";
import ChevronLeft from "../../icons/chevron-left";
import ChevronRight from "../../icons/chevron-right";
import { injectCSS } from "../../utils/inject-css";

const STYLE_ID = "ksui-scrollable-tabs-style";

const CSS = `
.ksui-stabs{position:relative;width:100%;border-bottom:1px solid var(--ks-border,rgba(39,39,42,0.5));}
.ksui-stabs-track{display:flex;align-items:stretch;gap:1.5rem;overflow-x:auto;overflow-y:hidden;padding-bottom:0;scroll-padding-inline:2.25rem;scrollbar-width:none;-ms-overflow-style:none;}
.ksui-stabs-track::-webkit-scrollbar{display:none;width:0;height:0;}
.ksui-stabs-tab{position:relative;display:inline-flex;align-items:center;gap:0.375rem;flex-shrink:0;padding:0.625rem 0;border:0;border-bottom:2px solid transparent;background:transparent;color:var(--ks-fg-muted,#a1a1aa);font-size:0.8125rem;line-height:1.25rem;font-weight:500;font-family:inherit;white-space:nowrap;cursor:pointer;transition:color 150ms ease,border-color 150ms ease;}
.ksui-stabs-tab:hover:not(:disabled){color:var(--ks-fg,#ffffff);}
.ksui-stabs-tab[aria-selected="true"]{color:var(--ks-fg,#ffffff);border-bottom-color:var(--ks-primary,#c9a961);font-weight:600;}
.ksui-stabs-tab:disabled{cursor:not-allowed;opacity:0.45;}
.ksui-stabs-tab:focus-visible{outline:none;box-shadow:inset 0 -2px 0 var(--ks-focus-ring,#c9a961);color:var(--ks-fg,#ffffff);}
.ksui-stabs-count{display:inline-flex;align-items:center;justify-content:center;min-width:1.125rem;height:1.125rem;padding:0 0.3125rem;border-radius:9999px;font-size:0.6875rem;line-height:1;font-weight:600;font-variant-numeric:tabular-nums;background:color-mix(in srgb, var(--ks-fg, #ffffff) 10%, transparent);color:var(--ks-fg-muted,#a1a1aa);}
.ksui-stabs-count[data-tone="danger"]{background:var(--ks-danger,#ef4444);color:var(--ksui-stabs-danger-fg,#ffffff);}
.ksui-stabs-count[data-tone="primary"]{background:color-mix(in srgb, var(--ks-primary, #c9a961) 20%, transparent);color:var(--ks-accent-selected-fg,#c9a961);}
.ksui-stabs-fade{pointer-events:none;position:absolute;top:0;bottom:1px;z-index:10;width:3rem;}
.ksui-stabs-fade[data-side="left"]{left:0;background:linear-gradient(to right, var(--ks-bg,#0a0a0a) 45%, transparent);}
.ksui-stabs-fade[data-side="right"]{right:0;background:linear-gradient(to left, var(--ks-bg,#0a0a0a) 45%, transparent);}
.ksui-stabs-caret{position:absolute;top:50%;z-index:20;display:inline-flex;align-items:center;justify-content:center;width:1.75rem;height:1.75rem;padding:0;border:0;background:transparent;color:var(--ks-fg-muted,#a1a1aa);transform:translateY(-50%);cursor:pointer;transition:color 150ms ease;}
.ksui-stabs-caret:hover{color:var(--ks-fg,#ffffff);}
.ksui-stabs-caret:focus-visible{outline:2px solid var(--ks-focus-ring,#c9a961);outline-offset:1px;border-radius:0.25rem;}
.ksui-stabs-caret[data-side="left"]{left:0;}
.ksui-stabs-caret[data-side="right"]{right:0;}
`;

function ensureStyle(): void {
  injectCSS(STYLE_ID, CSS);
}

export interface ScrollableTabItem {
  key: string;
  label: string;
  count?: number;
  badgeTone?: "neutral" | "primary" | "danger";
  disabled?: boolean;
}

export interface ScrollableTabsProps {
  /** Tab definitions when using the managed roving-focus tab list. */
  tabs: ScrollableTabItem[];
  /** Currently selected tab key. */
  activeKey: string;
  /** Called when the user activates a tab by click or keyboard arrow navigation. */
  onChange: (key: string) => void;
  /** Accessible label for the `role="tablist"` container. */
  ariaLabel: string;
  /** Optional custom CSS class on the outer hairline wrapper. */
  class?: string;
  /** Optional custom CSS class on the inner scroll track. */
  trackClass?: string;
  testId?: string;
}

/**
 * Flush underline tab strip that scrolls horizontally with hidden scrollbars, edge fades,
 * borderless directional carets, and horizontal roving keyboard navigation.
 */
export default function ScrollableTabs(props: ScrollableTabsProps): JSX.Element {
  ensureStyle();

  let trackRef: HTMLDivElement | undefined;
  const tabRefs = new Map<string, HTMLButtonElement>();
  const [canLeft, setCanLeft] = createSignal(false);
  const [canRight, setCanRight] = createSignal(false);

  const activeIndex = createMemo(() => {
    const idx = props.tabs.findIndex((t) => t.key === props.activeKey);
    return idx >= 0 ? idx : 0;
  });

  const roving = createRovingFocus({
    count: () => props.tabs.length,
    activeIndex,
    orientation: "horizontal",
    isDisabled: (i) => Boolean(props.tabs[i]?.disabled),
    onActiveChange: (nextIdx) => {
      const target = props.tabs[nextIdx];
      if (!target) return;
      props.onChange(target.key);
      queueMicrotask(() => {
        const el = tabRefs.get(target.key);
        el?.focus();
        scrollElementIntoView(el);
      });
    },
  });

  const prefersReducedMotion = () =>
    typeof window !== "undefined" &&
    Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

  const scrollElementIntoView = (el: HTMLElement | undefined) => {
    if (!el || typeof el.scrollIntoView !== "function") return;
    el.scrollIntoView({
      block: "nearest",
      inline: "nearest",
      behavior: prefersReducedMotion() ? "auto" : "smooth",
    });
  };

  const syncOverflow = () => {
    const el = trackRef;
    if (!el) return;
    setCanLeft(el.scrollLeft > 1);
    setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
  };

  const scrollByDir = (dir: -1 | 1) => {
    const el = trackRef;
    if (!el) return;
    const delta = Math.max(120, Math.round(el.clientWidth * 0.65)) * dir;
    if (typeof el.scrollBy === "function") {
      el.scrollBy({ left: delta, behavior: prefersReducedMotion() ? "auto" : "smooth" });
    } else {
      el.scrollLeft += delta;
    }
    syncOverflow();
  };

  onMount(() => {
    syncOverflow();
    const el = trackRef;
    if (!el || typeof window === "undefined") return;
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(syncOverflow) : null;
    ro?.observe(el);
    const mo = typeof MutationObserver !== "undefined" ? new MutationObserver(syncOverflow) : null;
    mo?.observe(el, { childList: true, subtree: true, characterData: true });
    if (document.fonts?.ready) {
      document.fonts.ready.then(syncOverflow, syncOverflow);
    }
    onCleanup(() => {
      ro?.disconnect();
      mo?.disconnect();
    });
  });

  createEffect(() => {
    const key = props.activeKey;
    queueMicrotask(() => {
      scrollElementIntoView(tabRefs.get(key));
      syncOverflow();
    });
  });

  return (
    <div
      class={`ksui-stabs ${props.class ?? ""}`.trim()}
      data-testid={props.testId ?? "scrollable-tabs"}
    >
      <Show when={canLeft()}>
        <div class="ksui-stabs-fade" data-side="left" aria-hidden="true" />
        <button
          type="button"
          class="ksui-stabs-caret"
          data-side="left"
          aria-label="Scroll tabs left"
          onClick={() => scrollByDir(-1)}
        >
          <ChevronLeft size={16} aria-hidden="true" />
        </button>
      </Show>

      <div
        ref={trackRef}
        role="tablist"
        aria-label={props.ariaLabel}
        onScroll={syncOverflow}
        onFocusIn={(e) => {
          const tabEl = (e.target as HTMLElement | null)?.closest<HTMLElement>('[role="tab"]');
          if (tabEl) scrollElementIntoView(tabEl);
        }}
        class={`ksui-stabs-track ${props.trackClass ?? ""}`.trim()}
      >
        <For each={props.tabs}>
          {(tab, i) => {
            const isSelected = () => tab.key === props.activeKey;
            return (
              <button
                ref={(el) => tabRefs.set(tab.key, el)}
                type="button"
                role="tab"
                data-tab-key={tab.key}
                aria-selected={isSelected()}
                tabIndex={roving.tabIndexFor(i())}
                disabled={tab.disabled}
                onClick={() => {
                  if (!tab.disabled) props.onChange(tab.key);
                }}
                onKeyDown={(e) => {
                  roving.onKeyDown(e);
                }}
                class="ksui-stabs-tab"
              >
                <span>{tab.label}</span>
                <Show when={tab.count !== undefined}>
                  <span
                    class="ksui-stabs-count"
                    data-tone={tab.badgeTone ?? "neutral"}
                  >
                    {tab.count}
                  </span>
                </Show>
              </button>
            );
          }}
        </For>
      </div>

      <Show when={canRight()}>
        <div class="ksui-stabs-fade" data-side="right" aria-hidden="true" />
        <button
          type="button"
          class="ksui-stabs-caret"
          data-side="right"
          aria-label="Scroll tabs right"
          onClick={() => scrollByDir(1)}
        >
          <ChevronRight size={16} aria-hidden="true" />
        </button>
      </Show>
    </div>
  );
}
