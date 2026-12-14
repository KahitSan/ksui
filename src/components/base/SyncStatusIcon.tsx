import { For, Show, type JSX } from "solid-js";
import CircleAlert from "../../icons/circle-alert";
import { uploadArrowFrames, uploadTray } from "../../icons/artwork/upload-frames";
import Tooltip from "./Tooltip";
import { injectCSS } from "../../utils/inject-css";

/** Where a saved row stands on its way to the server, like a file in a cloud drive. */
export type SyncState = "waiting" | "uploading" | "failed" | "needs-you";

const STYLE_ID = "ksui-sync-status-icon";
const FRAME_COUNT = uploadArrowFrames.length;
/**
 * One arrow frame shows at a time (step-end opacity, so no transform or reflow).
 * Without motion permission only the first frame shows: a still upload icon.
 */
export const STYLE_CSS = `
.ksui-sync-frame{opacity:0}
.ksui-sync-frame[data-frame="0"]{opacity:1}
@keyframes ksuiSyncFrame{0%{opacity:1}${(100 / FRAME_COUNT).toFixed(3)}%{opacity:0}100%{opacity:0}}
@media (prefers-reduced-motion:no-preference){
.ksui-sync-frame{animation:ksuiSyncFrame var(--ksui-sync-cycle,1.6s) step-end infinite;animation-delay:calc(var(--ksui-sync-cycle,1.6s) * (var(--ksui-sync-i) / ${FRAME_COUNT} - 1))}
}
`;

// Semi-transparent amber: visible against row text, quieter than the red states.
const WAITING_COLOR = "text-[color-mix(in_srgb,var(--ks-warning-fg,#fbbf24)_70%,transparent)]";
const DANGER_COLOR = "text-[var(--ks-danger-fg,#f87171)]";

const META: Record<SyncState, { text: string; color: string; cycle?: string }> = {
  waiting: { text: "Not uploaded yet. It will upload when the connection is back.", color: WAITING_COLOR, cycle: "1.6s" },
  // Faster loop while the upload is really happening.
  uploading: { text: "Uploading now.", color: WAITING_COLOR, cycle: "0.8s" },
  failed: { text: "Not uploaded. Open the save queue to retry or discard.", color: DANGER_COLOR },
  "needs-you": {
    text: "Needs you. Someone else changed this first. Open the save queue to choose.",
    color: DANGER_COLOR,
  },
};

/** The owned upload glyph with its arrow stepping through generated frames over the still tray. */
function UploadGlyph(props: { size: number; cycle: string }): JSX.Element {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 144 144"
      width={props.size}
      height={props.size}
      fill="none"
      stroke="none"
      aria-hidden="true"
      data-icon="cloud-upload-frames"
      style={{ "--ksui-sync-cycle": props.cycle }}
    >
      <path d={uploadTray} fill="currentColor" fill-rule="evenodd" />
      <For each={uploadArrowFrames}>
        {(d, i) => (
          <path
            class="ksui-sync-frame"
            data-frame={i()}
            style={{ "--ksui-sync-i": String(i()) }}
            d={d}
            fill="currentColor"
            fill-rule="evenodd"
          />
        )}
      </For>
    </svg>
  );
}

export interface SyncStatusIconProps {
  state: SyncState;
  /** Replaces the default tooltip and accessible name. */
  label?: string;
  size?: number;
  class?: string;
}

/**
 * A small icon on a row that is saved on the device but not uploaded yet.
 * No border and no background: it sits inline next to the row's text. Hover or focus shows why.
 */
export default function SyncStatusIcon(props: SyncStatusIconProps): JSX.Element {
  injectCSS(STYLE_ID, STYLE_CSS);
  const meta = () => META[props.state] ?? META.waiting;
  const text = () => props.label ?? meta().text;
  return (
    <Tooltip content={text()} class={props.class}>
      {/* Focusable so keyboard and touch users can read the tooltip too. */}
      <span
        role="img"
        tabIndex={0}
        aria-label={text()}
        data-testid="sync-status-icon"
        data-state={props.state}
        class={`inline-flex shrink-0 ${meta().color}`}
      >
        <Show
          when={meta().cycle}
          fallback={<CircleAlert size={props.size ?? 14} />}
        >
          {(cycle) => <UploadGlyph size={props.size ?? 14} cycle={cycle()} />}
        </Show>
      </span>
    </Tooltip>
  );
}

/** The icon state for a change the host keeps on this device. */
export function syncStateOf(status: "pending" | "sending" | "failed" | "conflict"): SyncState {
  if (status === "sending") return "uploading";
  if (status === "failed") return "failed";
  if (status === "conflict") return "needs-you";
  return "waiting";
}
