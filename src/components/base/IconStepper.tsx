import { For, Show, type Component, type JSX } from "solid-js";
import CheckBold from "../../icons/check-bold";
import { injectCSS } from "../../utils/inject-css";

const STYLE_ID = "ksui-icon-stepper-style";

const CSS = `
.ksui-istep{display:grid;width:100%;margin:0;padding:0.75rem 0;list-style:none;}
.ksui-istep-item{position:relative;display:flex;min-width:0;flex-direction:column;align-items:center;text-align:center;}
.ksui-istep-track{position:relative;display:flex;align-items:center;justify-content:center;width:100%;height:36px;}
@media (min-width:640px){.ksui-istep-track{height:42px;}}
.ksui-istep-rail{position:absolute;top:50%;height:3px;transform:translateY(-50%);background:var(--ks-border-strong,#3f3f46);}
.ksui-istep-rail[data-side="left"]{left:0;right:50%;}
.ksui-istep-rail[data-side="right"]{left:50%;right:0;}
.ksui-istep-rail[data-lit="true"]{background:color-mix(in srgb, var(--ks-primary, #c9a961) 65%, transparent);}
.ksui-istep-node{position:relative;z-index:1;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;width:36px;height:36px;padding:0;border-radius:9999px;border:1.5px solid var(--ks-border-strong,#3f3f46);background:var(--ks-surface-raised,#1a1a1a);color:var(--ks-fg-muted,#a1a1aa);box-shadow:none;overflow:hidden;transition:border-color 150ms ease,color 150ms ease;}
.ksui-istep-node::before{content:"";position:absolute;inset:0;border-radius:9999px;background:transparent;pointer-events:none;}
.ksui-istep-node > *{position:relative;z-index:1;}
@media (min-width:640px){.ksui-istep-node{width:42px;height:42px;}}
.ksui-istep-node[data-state="completed"]{border-color:color-mix(in srgb, var(--ks-primary, #c9a961) 60%, transparent);background:var(--ks-surface-raised,#1a1a1a);color:var(--ks-primary,#c9a961);}
.ksui-istep-node[data-state="completed"]::before{background:color-mix(in srgb, var(--ks-primary, #c9a961) 20%, transparent);}
.ksui-istep-node[data-state="active"]{border-width:2px;border-color:var(--ks-primary,#c9a961);background:var(--ks-surface-raised,#1a1a1a);color:var(--ks-primary,#c9a961);}
.ksui-istep-node[data-state="active"]::before{background:color-mix(in srgb, var(--ks-primary, #c9a961) 12%, transparent);}
.ksui-istep-node[data-interactive="true"]{cursor:pointer;}
.ksui-istep-node[data-interactive="true"]:focus-visible{outline:2px solid var(--ks-focus-ring,#c9a961);outline-offset:2px;}
.ksui-istep-label{margin-top:0.625rem;max-width:100%;padding:0 0.25rem;font-size:0.6875rem;line-height:1.25;font-weight:500;color:var(--ks-fg-muted,#a1a1aa);}
@media (min-width:640px){.ksui-istep-label{font-size:0.75rem;}}
.ksui-istep-label[data-state="active"]{font-weight:600;color:var(--ks-primary,#c9a961);}
.ksui-istep-label[data-state="completed"]{font-weight:600;color:var(--ks-fg,#ffffff);}
.ksui-istep-detail{margin-top:0.125rem;max-width:100%;padding:0 0.25rem;font-size:0.625rem;line-height:1.25;font-variant-numeric:tabular-nums;color:var(--ks-fg-muted,#a1a1aa);}
@media (min-width:640px){.ksui-istep-detail{font-size:0.6875rem;}}
.ksui-istep-subdetail{margin-top:0.125rem;max-width:100%;padding:0 0.25rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:var(--ks-font-mono,ui-monospace,"SF Mono","Cascadia Code",Menlo,Consolas,monospace);font-size:0.625rem;line-height:1.25;color:var(--ks-fg-subtle,#71717a);}
`;

function ensureStyle(): void {
  injectCSS(STYLE_ID, CSS);
}

export type IconStepperState = "completed" | "active" | "upcoming";

export type IconStepperIcon = Component<{
  size?: number;
  class?: string;
  "aria-hidden"?: boolean | "true" | "false";
}>;

export interface IconStepperStep {
  id: string;
  label: string;
  detail?: string;
  subdetail?: string;
  state: IconStepperState;
  icon: IconStepperIcon;
  iconSize?: number;
}

export interface IconStepperProps {
  steps: IconStepperStep[];
  ariaLabel?: string;
  /** Optional click handler to jump to a step. Renders the node as a button when provided. */
  onStepClick?: (step: IconStepperStep, index: number) => void;
  /** Replace completed step icons with a check mark. Default `false` (keep custom icon). */
  checkWhenCompleted?: boolean;
  class?: string;
  testId?: string;
}

/**
 * Flat horizontal icon stepper with split 3px midpoint rails and zero outer glow.
 */
export default function IconStepper(props: IconStepperProps): JSX.Element {
  ensureStyle();

  return (
    <ol
      aria-label={props.ariaLabel ?? "Progress"}
      data-testid={props.testId ?? "icon-stepper"}
      class={`ksui-istep ${props.class ?? ""}`.trim()}
      style={{
        "grid-template-columns": `repeat(${Math.max(1, props.steps.length)}, minmax(0, 1fr))`,
      }}
    >
      <For each={props.steps}>
        {(step, index) => {
          const isFirst = () => index() === 0;
          const isLast = () => index() === props.steps.length - 1;
          const prevLit = () => props.steps[index() - 1]?.state === "completed";
          const nextLit = () => step.state === "completed";
          const Glyph = () =>
            props.checkWhenCompleted && step.state === "completed" ? CheckBold : step.icon;
          const glyphSize = () => step.iconSize ?? 18;

          return (
            <li
              class="ksui-istep-item"
              aria-current={step.state === "active" ? "step" : undefined}
              data-step-id={step.id}
              data-step-state={step.state}
            >
              <div class="ksui-istep-track">
                <Show when={!isFirst()}>
                  <span
                    aria-hidden="true"
                    data-side="left"
                    data-lit={prevLit() ? "true" : undefined}
                    class="ksui-istep-rail"
                  />
                </Show>
                <Show when={!isLast()}>
                  <span
                    aria-hidden="true"
                    data-side="right"
                    data-lit={nextLit() ? "true" : undefined}
                    class="ksui-istep-rail"
                  />
                </Show>
                <Show
                  when={props.onStepClick}
                  fallback={
                    <span class="ksui-istep-node" data-state={step.state}>
                      {(() => {
                        const Icon = Glyph();
                        return <Icon size={glyphSize()} aria-hidden={true} />;
                      })()}
                    </span>
                  }
                >
                  {(onClick) => (
                    <button
                      type="button"
                      class="ksui-istep-node"
                      data-state={step.state}
                      data-interactive="true"
                      aria-label={`${step.label} (${step.state})`}
                      onClick={() => onClick()(step, index())}
                    >
                      {(() => {
                        const Icon = Glyph();
                        return <Icon size={glyphSize()} aria-hidden={true} />;
                      })()}
                    </button>
                  )}
                </Show>
              </div>
              <span class="ksui-istep-label" data-state={step.state}>
                {step.label}
              </span>
              <Show when={step.detail}>
                {(detail) => <span class="ksui-istep-detail">{detail()}</span>}
              </Show>
              <Show when={step.subdetail}>
                {(sub) => <span class="ksui-istep-subdetail">{sub()}</span>}
              </Show>
            </li>
          );
        }}
      </For>
    </ol>
  );
}
