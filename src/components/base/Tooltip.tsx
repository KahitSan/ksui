import { createUniqueId, type JSX } from "solid-js";
import { injectCSS } from "../../utils/inject-css";

const STYLE_ID = "ksui-tooltip-style";
const STYLE_CSS = `
.ksui-tooltip-bubble{opacity:0;}
.ksui-tooltip-wrap:hover>.ksui-tooltip-bubble,.ksui-tooltip-wrap:has(:focus-visible)>.ksui-tooltip-bubble{opacity:1;}
`;

interface TooltipProps {
  /** Text or JSX to show inside the tooltip bubble. */
  content: JSX.Element;
  /** Where the bubble sits relative to the trigger. Default "top". */
  placement?: "top" | "bottom";
  /** Horizontal anchor. "center" (default) centers the bubble on the trigger;
   *  "start" left-aligns it to the trigger's left edge instead — use when the
   *  trigger sits near a left edge (sidebar, viewport) where a centered bubble
   *  would slide underneath it. */
  align?: "center" | "start";
  /** Wrap long copy inside a fixed-width bubble instead of one nowrap line —
   *  pairs with `align="start"` for descriptive copy near a screen edge. */
  wrap?: boolean;
  /** Allow the trigger to be any element; the wrapper is a span. */
  children: JSX.Element;
  /** Extra classes on the wrapper. The wrapper is inline-flex so it sits
   *  cleanly inside flex rows next to the trigger element. */
  class?: string;
  /** Optional explicit id for the tooltip element. Auto-generated via
   *  `createUniqueId()` when omitted. Callers can pass this id forward
   *  as `aria-describedby` on a deeper focusable trigger when the wrapper
   *  span isn't the focusable surface — the W3C tooltip pattern wants
   *  describedby on the trigger itself, not on an ancestor. The wrapper
   *  also carries the same describedby so SRs that read by element type
   *  surface the description on the way through. */
  id?: string;
}

// Lightweight hover/focus tooltip. CSS-only — no JS positioning, no portal.
// Anchors to the trigger via group-hover and stays out of layout (absolute).
// For dense / clipped containers, prefer a portal-based picker instead; this
// is for short copy on buttons and chips ("Mark as payer", "Removes
// selections; nothing else is lost", etc.) that needs to read more clearly
// than the native `title=` attribute.
//
// A11y notes:
//   - The bubble carries `role="tooltip"` and a stable id, so assistive
//     tech can find it via the AT tree. We removed an earlier `aria-hidden`
//     because it actively contradicted the role: ATs saw "tooltip" and
//     then "skip me", which left screen-reader users with a tooltip
//     advertised but unreadable.
//   - The wrapper carries `aria-describedby={tooltipId}` so navigating
//     into the wrapper surfaces the description. The W3C tooltip pattern
//     prefers describedby on the focusable trigger itself; since the
//     trigger is `props.children` (any element) and Solid has no
//     cloneElement, the trigger-level wiring lives with the caller in
//     specific cases that need it. See issue 627 for the broader sweep that
//     introduces a directive-based wiring API.
export default function Tooltip(props: TooltipProps): JSX.Element {
  injectCSS(STYLE_ID, STYLE_CSS);
  const generatedId = createUniqueId();
  const tooltipId = () => props.id ?? generatedId;
  const placement = () => props.placement ?? "top";
  const align = () => props.align ?? "center";
  return (
    <span
      class={`ksui-tooltip-wrap relative inline-flex group/tt ${props.class ?? ""}`}
      data-tooltip-wrap
      data-tooltip-trigger="true"
      aria-describedby={tooltipId()}
    >
      {props.children}
      <span
        role="tooltip"
        id={tooltipId()}
        class={`ksui-tooltip-bubble pointer-events-none absolute px-2 py-1 rounded-md bg-[var(--ks-overlay-surface,#18181b)] border border-[color-mix(in_srgb,var(--ks-border-strong,#3f3f46)_80%,transparent)] text-[11px] text-[var(--ks-fg,#ffffff)] transition-opacity duration-150 delay-150 z-50 shadow-lg ${
          align() === "start" ? "left-0" : "left-1/2 -translate-x-1/2"
        } ${props.wrap ? "whitespace-normal w-max max-w-[260px]" : "whitespace-nowrap"} ${
          placement() === "bottom" ? "top-full mt-1" : "bottom-full mb-1"
        }`}
      >
        {props.content}
      </span>
    </span>
  );
}
