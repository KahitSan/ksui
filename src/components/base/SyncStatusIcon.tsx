import { type JSX } from "solid-js";
import { Dynamic } from "solid-js/web";
import CloudUpload from "../../icons/cloud-upload";
import LoaderCircle from "../../icons/loader-circle";
import CircleAlert from "../../icons/circle-alert";
import Tooltip from "./Tooltip";
import { injectCSS } from "../../utils/inject-css";

/** Where a saved row stands on its way to the server, like a file in a cloud drive. */
export type SyncState = "waiting" | "uploading" | "failed" | "needs-you";

const STYLE_ID = "ksui-sync-status-icon";
// Spins only when the user allows motion; the icon still reads "uploading" without it.
const STYLE_CSS = `
@keyframes ksuiSyncSpin{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:no-preference){.ksui-sync-spin{animation:ksuiSyncSpin 1s linear infinite}}
`;

const META: Record<SyncState, { icon: typeof CloudUpload; text: string; color: string }> = {
  waiting: {
    icon: CloudUpload,
    text: "Not uploaded yet. It will upload when the connection is back.",
    color: "text-[var(--ks-fg-muted,#a1a1aa)]",
  },
  uploading: {
    icon: LoaderCircle,
    text: "Uploading now.",
    color: "text-[var(--ks-info-fg,#7dd3fc)]",
  },
  failed: {
    icon: CircleAlert,
    text: "Not uploaded. Open the save queue to retry or discard.",
    color: "text-[var(--ks-warning-fg,#fbbf24)]",
  },
  "needs-you": {
    icon: CircleAlert,
    text: "Needs you. Someone else changed this first. Open the save queue to choose.",
    color: "text-[var(--ks-danger-fg,#f87171)]",
  },
};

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
        <Dynamic
          component={meta().icon}
          size={props.size ?? 14}
          class={props.state === "uploading" ? "ksui-sync-spin" : undefined}
        />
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
