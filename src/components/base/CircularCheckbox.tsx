import { Show, type JSX } from "solid-js";
import Check from "../../icons/check";
import Minus from "../../icons/minus";
import { injectCSS } from "../../utils/inject-css";

const STYLE_ID = "ksui-circular-checkbox-style";

const CSS = `
.ksui-ccb{display:inline-flex;align-items:center;gap:0.5rem;padding:0;border:0;background:transparent;text-align:left;cursor:pointer;user-select:none;color:var(--ks-fg,#ffffff);font-size:0.875rem;line-height:1.25rem;font-family:inherit;}
.ksui-ccb:focus-visible{outline:none;}
.ksui-ccb:disabled{cursor:not-allowed;opacity:0.5;}
.ksui-ccb-circle{display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;flex-shrink:0;border-radius:9999px;border:1.5px solid var(--ks-border-strong,#3f3f46);background:transparent;color:var(--ks-fg-on-primary,#0a0a0a);transition:background-color 150ms ease,border-color 150ms ease,color 150ms ease;}
.ksui-ccb:hover:not(:disabled) .ksui-ccb-circle{border-color:var(--ks-primary,#c9a961);}
.ksui-ccb:focus-visible .ksui-ccb-circle{box-shadow:0 0 0 2px var(--ks-focus-ring-offset,#0a0a0a),0 0 0 4px var(--ks-focus-ring,#c9a961);}
.ksui-ccb-circle[data-checked="true"],.ksui-ccb-circle[data-checked="mixed"]{border-color:var(--ks-primary,#c9a961);background:var(--ks-primary,#c9a961);color:var(--ks-fg-on-primary,#0a0a0a);}
.ksui-ccb-circle[data-size="sm"]{width:16px;height:16px;}
.ksui-ccb-circle[data-size="lg"]{width:20px;height:20px;}
.ksui-ccb-glyph{display:inline-flex;align-items:center;justify-content:center;border:0;background:transparent;color:inherit;}
.ksui-ccb-label{min-width:0;color:var(--ks-fg,#ffffff);}
`;

function ensureStyle(): void {
  injectCSS(STYLE_ID, CSS);
}

export type CircularCheckboxState = boolean | "indeterminate";

export interface CircularCheckboxProps {
  /** Checked state. Pass `"indeterminate"` for partial selection (e.g. select-all header). */
  checked: CircularCheckboxState;
  /** Called with the next boolean state when toggled. */
  onChange: (checked: boolean) => void;
  /** Accessible label when no visible label is rendered. */
  ariaLabel?: string;
  /** Optional visible label rendered beside the circle. */
  label?: JSX.Element | (() => JSX.Element);
  /** Visual circle size. Default `"md"` (18px). */
  size?: "sm" | "md" | "lg";
  disabled?: boolean;
  id?: string;
  class?: string;
  "data-testid"?: string;
}

/**
 * Accessible 3-state circular checkmark control (`unchecked`, `checked`, `indeterminate`).
 */
export default function CircularCheckbox(props: CircularCheckboxProps): JSX.Element {
  ensureStyle();

  const ariaChecked = (): "true" | "false" | "mixed" => {
    if (props.checked === "indeterminate") return "mixed";
    return props.checked ? "true" : "false";
  };

  const toggle = () => {
    if (props.disabled) return;
    props.onChange(props.checked === "indeterminate" ? true : !props.checked);
  };

  const iconSize = () => (props.size === "sm" ? 10 : props.size === "lg" ? 12 : 11);

  return (
    <button
      id={props.id}
      type="button"
      role="checkbox"
      aria-checked={ariaChecked()}
      aria-label={props.ariaLabel}
      disabled={props.disabled}
      data-testid={props["data-testid"]}
      data-state={ariaChecked() === "mixed" ? "indeterminate" : ariaChecked() === "true" ? "checked" : "unchecked"}
      onClick={toggle}
      onKeyDown={(e) => {
        if (e.key === " " || e.key === "Enter") {
          e.preventDefault();
          toggle();
        }
      }}
      class={`ksui-ccb ${props.class ?? ""}`.trim()}
    >
      <span
        aria-hidden="true"
        data-checked={ariaChecked()}
        data-size={props.size ?? "md"}
        class="ksui-ccb-circle"
      >
        <Show when={props.checked === true}>
          <span class="ksui-ccb-glyph">
            <Check size={iconSize()} stroke-width={3} aria-hidden="true" />
          </span>
        </Show>
        <Show when={props.checked === "indeterminate"}>
          <span class="ksui-ccb-glyph">
            <Minus size={iconSize()} stroke-width={3} aria-hidden="true" />
          </span>
        </Show>
      </span>
      <Show when={props.label !== undefined}>
        <span class="ksui-ccb-label">
          {typeof props.label === "function" ? props.label() : props.label}
        </span>
      </Show>
    </button>
  );
}
