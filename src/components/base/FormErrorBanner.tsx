import { Show, type JSX } from "solid-js";
import AlertCircle from "../../icons/alert-circle";

interface FormErrorBannerProps {
  /** The error message to display. When falsy (null / undefined / empty
   *  string) the banner renders nothing, so callers do not need to wrap
   *  it in their own <Show>. */
  message: string | null | undefined;
  /** Extra classes on the banner. Use this for margin spacing such as
   *  "mt-3" or "mb-3" — the banner ships no margin of its own. */
  class?: string;
}

// Standard form error banner: bordered semantic alert with leading danger icon.
// Self-guarding — renders nothing when message is falsy, so callers skip <Show>.
export default function FormErrorBanner(props: FormErrorBannerProps): JSX.Element {
  return (
    <Show when={props.message}>
      <div
        role="alert"
        class={`flex items-start gap-2 rounded-md border border-[var(--ks-danger-border,color-mix(in_srgb,var(--ks-danger,#ef4444)_35%,transparent))] bg-[var(--ks-danger-bg,rgba(239,68,68,0.12))] px-3 py-2 text-xs text-[var(--ks-danger-fg,#f87171)] ${props.class ?? ""}`}
      >
        <AlertCircle size={15} class="mt-0.5 shrink-0" aria-hidden="true" />
        <span>{props.message}</span>
      </div>
    </Show>
  );
}
