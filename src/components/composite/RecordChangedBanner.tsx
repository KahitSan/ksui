import { Show, type JSX } from "solid-js";
import AlertCircle from "../../icons/alert-circle";
import TriangleAlert from "../../icons/triangle-alert";
import Button from "../base/Button";

export type RecordChangedState = "changed" | "deleted";

export interface RecordChangedBannerProps {
  /** Whether the open record was modified or deleted elsewhere. Null/undefined
   *  renders nothing so callers can mount this unconditionally. */
  state: RecordChangedState | null | undefined;
  /** Called when the user clicks "Show their changes" in the changed state. */
  onShowChanges?: () => void;
  /** Extra classes on the banner container. */
  class?: string;
  /** Optional test id. */
  testId?: string;
}

/**
 * Notice shown inside an open edit form or dialog when another session updates
 * or deletes the same record.
 */
export default function RecordChangedBanner(props: RecordChangedBannerProps): JSX.Element {
  return (
    <Show when={props.state}>
      {(state) => {
        const isDeleted = () => state() === "deleted";
        return (
          <div
            role={isDeleted() ? "alert" : "status"}
            data-testid={props.testId ?? "record-changed-banner"}
            class={`flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2 text-xs ${
              isDeleted()
                ? "border-[var(--ks-danger-border,color-mix(in_srgb,var(--ks-danger,#ef4444)_35%,transparent))] bg-[var(--ks-danger-bg,rgba(239,68,68,0.12))] text-[var(--ks-danger-fg,#f87171)]"
                : "border-[var(--ks-warning-border,color-mix(in_srgb,var(--ks-warning,#f59e0b)_35%,transparent))] bg-[var(--ks-warning-bg,rgba(245,158,11,0.12))] text-[var(--ks-warning-fg,#fbbf24)]"
            } ${props.class ?? ""}`}
          >
            <div class="flex min-w-0 flex-1 items-center gap-2">
              <Show
                when={isDeleted()}
                fallback={<TriangleAlert size={15} class="shrink-0" aria-hidden="true" />}
              >
                <AlertCircle size={15} class="shrink-0" aria-hidden="true" />
              </Show>
              <span class="min-w-0 break-words">
                {isDeleted()
                  ? "Someone else deleted this record."
                  : "Someone else changed this record."}
              </span>
            </div>
            <Show when={!isDeleted() && props.onShowChanges}>
              <Button
                type="button"
                intent="secondary"
                variant="ghost"
                size="sm"
                noScanline
                onClick={() => props.onShowChanges?.()}
                class="shrink-0 text-[var(--ks-warning-fg,#fbbf24)]"
              >
                Show their changes
              </Button>
            </Show>
          </div>
        );
      }}
    </Show>
  );
}
