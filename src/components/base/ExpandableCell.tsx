import {
  createEffect,
  createSignal,
  onCleanup,
  onMount,
  Show,
  type JSX,
} from "solid-js";
import ChevronDown from "../../icons/chevron-down";
import { injectCSS } from "../../utils/inject-css";

const STYLE_ID = "ksui-expandable-cell-style";

const EXPANDABLE_CELL_CSS = `
.ksui-expandable-cell{display:flex;align-items:flex-start;gap:0.375rem;min-width:0;max-width:100%;}
.ksui-expandable-content{flex:1 1 auto;min-width:0;}
.ksui-expandable-primary{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.ksui-expandable-secondary{display:-webkit-box;overflow:hidden;-webkit-box-orient:vertical;-webkit-line-clamp:1;white-space:normal;word-break:break-word;margin-top:0.125rem;font-size:0.75rem;line-height:1.35;color:var(--ks-fg-muted,#a1a1aa);}
.ksui-expandable-cell[data-expanded="true"] .ksui-expandable-primary{overflow:visible;text-overflow:clip;white-space:normal;word-break:break-word;}
.ksui-expandable-cell[data-expanded="true"] .ksui-expandable-secondary{display:block;overflow:visible;-webkit-line-clamp:unset;white-space:normal;word-break:break-word;}
.ksui-expandable-caret{display:inline-flex;flex:0 0 auto;align-items:center;justify-content:center;width:1.25rem;height:1.25rem;padding:0;margin-top:0.0625rem;border:0;border-radius:0.25rem;background:transparent;color:var(--ks-fg-subtle,#71717a);cursor:pointer;transition:color 0.15s ease,transform 0.15s ease;}
.ksui-expandable-caret:hover{color:var(--ks-fg,#ffffff);}
.ksui-expandable-caret:focus-visible{outline:2px solid var(--ks-focus-ring,#c9a961);outline-offset:1px;}
.ksui-expandable-caret-icon{display:inline-flex;transition:transform 0.15s ease;}
.ksui-expandable-cell[data-expanded="true"] .ksui-expandable-caret-icon{transform:rotate(180deg);}
@media (prefers-reduced-motion:reduce){.ksui-expandable-caret,.ksui-expandable-caret-icon{transition:none;}}
.ksui-datatable-td:has(.ksui-expandable-cell){max-width:min(26rem,45vw);vertical-align:top;}
.ksui-datatable-td:has(.ksui-expandable-cell[data-expanded="true"]){white-space:normal;word-break:break-word;}
`;

export interface ExpandableCellProps {
  /** Primary plain-text label (used when `primary` render prop is not provided). */
  text?: string;
  /** Optional custom renderer for the primary line. Pass a function, never a raw element. */
  primary?: () => JSX.Element;
  /** Optional secondary content (clamped to 1 line collapsed, unwrapped expanded). */
  secondary?: () => JSX.Element;
  /** Show the caret even when overflow cannot be measured automatically. */
  alwaysShowCaret?: boolean;
  /** Hint that hidden secondary details exist beyond what is visible collapsed. */
  hasMoreDetails?: boolean;
  /** Controlled expansion state. */
  expanded?: boolean;
  /** Called when the user toggles expansion. */
  onExpandedChange?: (expanded: boolean) => void;
  /** Accessible label when collapsed. */
  expandLabel?: string;
  /** Accessible label when expanded. */
  collapseLabel?: string;
  testId?: string;
  class?: string;
}

function isOverflowing(el: HTMLElement | undefined): boolean {
  if (!el) return false;
  return el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1;
}

/**
 * Inline table cell that truncates long text when collapsed and expands downward
 * via a borderless clickable downward caret without firing row click handlers.
 */
export default function ExpandableCell(props: ExpandableCellProps): JSX.Element {
  injectCSS(STYLE_ID, EXPANDABLE_CELL_CSS);

  const [internalExpanded, setInternalExpanded] = createSignal(false);
  const [overflows, setOverflows] = createSignal(false);

  let primaryRef: HTMLDivElement | undefined;
  let secondaryRef: HTMLDivElement | undefined;

  const isControlled = () => props.expanded !== undefined;
  const expanded = () => (isControlled() ? Boolean(props.expanded) : internalExpanded());
  const showCaret = () =>
    Boolean(props.alwaysShowCaret) || Boolean(props.hasMoreDetails) || overflows() || expanded();

  const measure = () => {
    if (expanded()) return;
    setOverflows(isOverflowing(primaryRef) || isOverflowing(secondaryRef));
  };

  onMount(() => {
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    if (primaryRef) observer.observe(primaryRef);
    if (secondaryRef) observer.observe(secondaryRef);
    onCleanup(() => observer.disconnect());
  });

  createEffect(() => {
    void props.text;
    void props.primary;
    void props.secondary;
    measure();
  });

  const toggle = (event: MouseEvent | KeyboardEvent) => {
    event.stopPropagation();
    const next = !expanded();
    if (!isControlled()) setInternalExpanded(next);
    props.onExpandedChange?.(next);
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      toggle(event);
    }
  };

  const ariaLabel = () =>
    expanded()
      ? (props.collapseLabel ?? "Collapse details")
      : (props.expandLabel ?? "Expand details");

  return (
    <div
      class={`ksui-expandable-cell ${props.class ?? ""}`.trim()}
      data-testid={props.testId ?? "expandable-cell"}
      data-expanded={expanded() ? "true" : "false"}
    >
      <div class="ksui-expandable-content">
        <div ref={primaryRef} class="ksui-expandable-primary">
          <Show when={props.primary} fallback={props.text ?? ""}>
            {(renderPrimary) => renderPrimary()()}
          </Show>
        </div>
        <Show when={props.secondary}>
          {(renderSecondary) => (
            <div ref={secondaryRef} class="ksui-expandable-secondary">
              {renderSecondary()()}
            </div>
          )}
        </Show>
      </div>
      <Show when={showCaret()}>
        <button
          type="button"
          class="ksui-expandable-caret"
          data-testid="expandable-cell-caret"
          aria-expanded={expanded()}
          aria-label={ariaLabel()}
          onClick={toggle}
          onKeyDown={handleKeyDown}
        >
          <span class="ksui-expandable-caret-icon" aria-hidden="true">
            <ChevronDown size={14} />
          </span>
        </button>
      </Show>
    </div>
  );
}
