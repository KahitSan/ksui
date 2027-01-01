import { Show, type JSX } from "solid-js";
import { injectCSS } from "../../utils/inject-css";

const STYLE_ID = "ksui-empty-state-style";

const CSS = `
.ksui-empty{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;margin:0 auto;max-width:26rem;padding:2.5rem 1.25rem;color:var(--ks-fg,#ffffff);}
.ksui-empty[data-compact="true"]{padding:1.5rem 1rem;max-width:22rem;}
.ksui-empty-art{display:flex;align-items:center;justify-content:center;margin-bottom:1rem;color:var(--ks-primary,#c9a961);}
.ksui-empty[data-compact="true"] .ksui-empty-art{margin-bottom:0.75rem;}
.ksui-empty-svg{display:block;width:112px;height:88px;}
.ksui-empty[data-compact="true"] .ksui-empty-svg{width:84px;height:66px;}
.ksui-empty-media{margin-bottom:1rem;width:100%;max-width:22rem;border-radius:var(--ks-radius-lg,0.75rem);overflow:hidden;border:1px solid var(--ks-border,rgba(39,39,42,0.5));background:var(--ks-surface-raised,#1a1a1a);}
.ksui-empty-title{margin:0;font-size:0.9375rem;line-height:1.35rem;font-weight:600;color:var(--ks-fg,#ffffff);}
.ksui-empty[data-compact="true"] .ksui-empty-title{font-size:0.875rem;line-height:1.25rem;}
.ksui-empty-desc{margin:0.375rem 0 0;font-size:0.8125rem;line-height:1.25rem;color:var(--ks-fg-muted,#a1a1aa);}
.ksui-empty-action{margin-top:1rem;display:flex;align-items:center;justify-content:center;gap:0.5rem;flex-wrap:wrap;}
`;

function ensureStyle(): void {
  injectCSS(STYLE_ID, CSS);
}

export interface EmptyStateProps {
  /** Short headline describing the empty state. */
  title: string;
  /** Plain-language helper text shown beneath the headline. */
  description?: string;
  /** Custom SVG illustration renderer. Replaces the default geometric art. */
  illustration?: () => JSX.Element;
  /** Optional looping vignette or preview media renderer shown above the title. */
  media?: () => JSX.Element;
  /** Optional primary or secondary action renderer (e.g. a Button). */
  action?: () => JSX.Element;
  /** Tighter spacing for compact panels and table wells. */
  compact?: boolean;
  /** Hide the default illustration when only text/media is desired. */
  hideIllustration?: boolean;
  class?: string;
  "data-testid"?: string;
}

function DefaultEmptyIllustration(): JSX.Element {
  return (
    <svg
      class="ksui-empty-svg"
      viewBox="0 0 112 88"
      fill="none"
      aria-hidden="true"
      data-testid="empty-state-default-art"
    >
      <rect
        x="20"
        y="14"
        width="72"
        height="60"
        rx="10"
        fill="var(--ks-surface-raised,#1a1a1a)"
        stroke="var(--ks-border-strong,#3f3f46)"
        stroke-width="2"
      />
      <rect
        x="32"
        y="28"
        width="28"
        height="6"
        rx="3"
        fill="var(--ks-primary,#c9a961)"
        fill-opacity="0.72"
      />
      <rect
        x="32"
        y="42"
        width="46"
        height="5"
        rx="2.5"
        fill="var(--ks-fg-subtle,#71717a)"
        fill-opacity="0.45"
      />
      <rect
        x="32"
        y="54"
        width="34"
        height="5"
        rx="2.5"
        fill="var(--ks-fg-subtle,#71717a)"
        fill-opacity="0.32"
      />
      <circle
        cx="84"
        cy="62"
        r="13"
        fill="var(--ks-overlay-surface,#18181b)"
        stroke="var(--ks-primary,#c9a961)"
        stroke-width="2"
      />
      <path
        d="M79 62h10M84 57v10"
        stroke="var(--ks-primary,#c9a961)"
        stroke-width="2"
        stroke-linecap="round"
        opacity="0.85"
      />
    </svg>
  );
}

/**
 * Centered theme-tokenized empty state with calm vector art, headline, helper text, and optional CTA.
 */
export default function EmptyState(props: EmptyStateProps): JSX.Element {
  ensureStyle();

  return (
    <div
      class={`ksui-empty ${props.class ?? ""}`.trim()}
      data-compact={props.compact ? "true" : undefined}
      data-testid={props["data-testid"] ?? "empty-state"}
    >
      <Show when={props.media}>
        {(renderMedia) => <div class="ksui-empty-media">{renderMedia()()}</div>}
      </Show>
      <Show when={!props.media && !props.hideIllustration}>
        <div class="ksui-empty-art">
          {props.illustration ? props.illustration() : <DefaultEmptyIllustration />}
        </div>
      </Show>
      <p class="ksui-empty-title">{props.title}</p>
      <Show when={props.description}>
        <p class="ksui-empty-desc">{props.description}</p>
      </Show>
      <Show when={props.action}>
        {(renderAction) => <div class="ksui-empty-action">{renderAction()()}</div>}
      </Show>
    </div>
  );
}
