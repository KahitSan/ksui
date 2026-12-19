import { Show, type JSX } from "solid-js";
import AlertCircle from "../../icons/alert-circle";
import RefreshCw from "../../icons/refresh-cw";
import { formatLoadError } from "../../utils/load-error";
import Button from "../base/Button";

export interface LoadErrorStateProps {
  /** Raw error, HTTP status, or message. Formatted into plain words so raw
   *  transport errors like "Failed to fetch" are never exposed. */
  error: unknown;
  /** Retry callback wired to the Try again button. */
  onRetry?: () => void;
  /** When true, the button reads "Trying…" and is disabled. */
  retrying?: boolean;
  /** Resource noun used for the button's accessible name, e.g. "clients" ->
   *  "Try again loading clients". */
  resourceLabel?: string;
  /** Tighter padding for inline containers such as combobox popups. */
  compact?: boolean;
  /** Extra classes on the outer alert container. */
  class?: string;
  /** Optional test id prefix. */
  testId?: string;
}

/**
 * Single semantic alert row for a failed read/search. Displays a plain-word
 * reason alongside a Try again action using theme tokens.
 */
export default function LoadErrorState(props: LoadErrorStateProps): JSX.Element {
  const message = () => formatLoadError(props.error);
  const buttonLabel = () => (props.retrying ? "Trying…" : "Try again");
  const ariaLabel = () => {
    const label = props.resourceLabel?.trim();
    if (props.retrying) return label ? `Trying to load ${label}` : "Trying again";
    return label ? `Try again loading ${label}` : "Try again";
  };

  return (
    <div
      role="alert"
      data-testid={props.testId ?? "load-error-state"}
      class={`flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--ks-danger-border,color-mix(in_srgb,var(--ks-danger,#ef4444)_35%,transparent))] bg-[var(--ks-danger-bg,rgba(239,68,68,0.12))] text-[var(--ks-danger-fg,#f87171)] ${
        props.compact ? "px-2.5 py-2 text-xs" : "px-3 py-2.5 text-sm"
      } ${props.class ?? ""}`}
    >
      <div class="flex min-w-0 flex-1 items-center gap-2">
        <AlertCircle size={props.compact ? 14 : 16} class="shrink-0" aria-hidden="true" />
        <span class="min-w-0 break-words">{message()}</span>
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
          icon={props.retrying ? undefined : (p) => <RefreshCw size={13} class={p.class} aria-hidden="true" />}
          noScanline
          class="shrink-0"
        >
          {buttonLabel()}
        </Button>
      </Show>
    </div>
  );
}
