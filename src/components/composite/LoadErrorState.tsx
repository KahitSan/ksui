import { Show, type JSX } from "solid-js";
import AlertCircle from "../../icons/alert-circle";
import RefreshCw from "../../icons/refresh-cw";
import {
  classifyLoadErrorScenario,
  formatLoadError,
  getLoadErrorCopy,
  type LoadErrorScenario,
} from "../../utils/load-error";
import Button from "../base/Button";
import LoadErrorIllustration from "../base/LoadErrorIllustration";

export type LoadErrorStateVariant = "page" | "inline";

export interface LoadErrorSecondaryAction {
  label: string;
  onClick: () => void;
}

export interface LoadErrorStateProps {
  /** Raw error, HTTP status, or message. Classified into a friendly scenario
   *  so raw transport errors like "Failed to fetch" are never exposed. */
  error: unknown;
  /** Optional explicit HTTP status code to aid scenario classification. */
  status?: number | null;
  /** Optional explicit scenario override for copy and illustration. */
  scenario?: LoadErrorScenario;
  /** Optional custom heading (page variant only). */
  title?: string;
  /** Optional custom body copy. */
  message?: string;
  /** Retry callback wired to the Try again button. */
  onRetry?: () => void;
  /** When true, the button reads "Trying…" and is disabled. */
  retrying?: boolean;
  /** Resource noun used for the button's accessible name, e.g. "clients" ->
   *  "Try again loading clients". */
  resourceLabel?: string;
  /** Tighter inline alert row (kept for backward compatibility; selects
   *  `variant="inline"` when `variant` is not explicitly provided). */
  compact?: boolean;
  /** Layout variant: centered illustrated `"page"` (default) or compact `"inline"` row. */
  variant?: LoadErrorStateVariant;
  /** Optional raw error code/detail rendered inside a collapsed `<details>` toggle. */
  technicalDetails?: string;
  /** Optional secondary action rendered beside Try again (page variant). */
  secondaryAction?: LoadErrorSecondaryAction;
  /** Extra classes on the outer container. */
  class?: string;
  /** Optional test id prefix. */
  testId?: string;
}

/**
 * Friendly load error state with two variants:
 * - `"page"` (default): centered, calm illustrated state with plain-English copy,
 *   Try again primary button, optional secondary action, and collapsible technical details.
 * - `"inline"` (or `compact`): tight single semantic alert row for pickers and forms.
 */
export default function LoadErrorState(props: LoadErrorStateProps): JSX.Element {
  const variant = (): LoadErrorStateVariant => props.variant ?? (props.compact ? "inline" : "page");
  const scenario = (): LoadErrorScenario =>
    props.scenario ?? classifyLoadErrorScenario(props.error, props.status);
  const copy = () => getLoadErrorCopy(scenario());
  const inlineMessage = () => props.message ?? formatLoadError(props.error);
  const pageTitle = () => props.title ?? copy().title;
  const pageMessage = () => props.message ?? copy().message;
  const buttonLabel = () => (props.retrying ? "Trying…" : "Try again");
  const ariaLabel = () => {
    const label = props.resourceLabel?.trim();
    if (props.retrying) return label ? `Trying to load ${label}` : "Trying again";
    return label ? `Try again loading ${label}` : "Try again";
  };
  const detailsText = () => props.technicalDetails?.trim() ?? "";

  return (
    <Show
      when={variant() === "page"}
      fallback={
        <div
          role="alert"
          data-testid={props.testId ?? "load-error-state"}
          data-scenario={scenario()}
          data-variant="inline"
          class={`flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--ks-danger-border,color-mix(in_srgb,var(--ks-danger,#ef4444)_35%,transparent))] bg-[var(--ks-danger-bg,rgba(239,68,68,0.12))] text-[var(--ks-danger-fg,#f87171)] ${
            props.compact ? "px-2.5 py-2 text-xs" : "px-3 py-2.5 text-sm"
          } ${props.class ?? ""}`}
        >
          <div class="flex min-w-0 flex-1 items-center gap-2">
            <AlertCircle size={props.compact ? 14 : 16} class="shrink-0" aria-hidden="true" />
            <span class="min-w-0 break-words">{inlineMessage()}</span>
          </div>
          <Show when={props.onRetry}>
            <Button
              type="button"
              intent="danger"
              variant="ghost"
              size="sm"
              disabled={props.retrying}
              aria-label={ariaLabel()}
              onClick={() => props.onRetry?.()}
              icon={
                props.retrying
                  ? undefined
                  : (p) => <RefreshCw size={13} class={p.class} aria-hidden="true" />
              }
              noScanline
              class="shrink-0"
            >
              {buttonLabel()}
            </Button>
          </Show>
        </div>
      }
    >
      <div
        role="alert"
        data-testid={props.testId ?? "load-error-state"}
        data-scenario={scenario()}
        data-variant="page"
        class={`flex w-full min-h-[360px] flex-col items-center justify-center px-6 py-12 text-center ${props.class ?? ""}`}
      >
        <LoadErrorIllustration scenario={scenario()} class="mb-5 h-28 w-44 shrink-0" />

        <h2 class="text-xl font-semibold tracking-tight text-[var(--ks-fg,#ffffff)]">
          {pageTitle()}
        </h2>

        <p class="mt-2 max-w-md text-sm leading-relaxed text-[var(--ks-fg-muted,#a1a1aa)]">
          {pageMessage()}
        </p>

        <Show when={props.onRetry || props.secondaryAction}>
          <div class="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Show when={props.onRetry}>
              <Button
                type="button"
                intent="primary"
                variant="clip1"
                disabled={props.retrying}
                aria-label={ariaLabel()}
                onClick={() => props.onRetry?.()}
                icon={
                  props.retrying
                    ? undefined
                    : (p) => <RefreshCw size={15} class={p.class} aria-hidden="true" />
                }
                noScanline
              >
                {buttonLabel()}
              </Button>
            </Show>
            <Show when={props.secondaryAction}>
              {(action) => (
                <Button
                  type="button"
                  intent="secondary"
                  variant="ghost"
                  onClick={() => action().onClick()}
                  noScanline
                >
                  {action().label}
                </Button>
              )}
            </Show>
          </div>
        </Show>

        <Show when={detailsText().length > 0}>
          <details
            data-testid={`${props.testId ?? "load-error-state"}-details`}
            class="mt-6 w-full max-w-md text-left"
          >
            <summary class="cursor-pointer select-none text-center text-xs font-medium text-[var(--ks-fg-subtle,#71717a)] transition-colors hover:text-[var(--ks-fg-muted,#a1a1aa)]">
              Technical details
            </summary>
            <pre class="mt-2 overflow-x-auto whitespace-pre-wrap break-words rounded-md border border-[var(--ks-border,rgba(39,39,42,0.5))] bg-[var(--ks-surface-sunken,#141414)] px-3 py-2.5 text-xs leading-relaxed text-[var(--ks-fg-muted,#a1a1aa)]">
              {detailsText()}
            </pre>
          </details>
        </Show>
      </div>
    </Show>
  );
}
