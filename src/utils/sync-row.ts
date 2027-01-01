import { injectCSS } from "./inject-css";

const STYLE_ID = "ksui-sync-row-style";

const CSS = `
.ksui-sync-row-pending{background:var(--ks-warning-bg,rgba(245,158,11,0.12));box-shadow:inset 3px 0 0 var(--ks-warning,#f59e0b);}
.ksui-sync-row-syncing{background:var(--ks-warning-bg,rgba(245,158,11,0.12));box-shadow:inset 3px 0 0 var(--ks-warning,#f59e0b);}
.ksui-sync-row-failed{background:var(--ks-danger-bg,rgba(239,68,68,0.12));box-shadow:inset 3px 0 0 var(--ks-danger,#ef4444);}
.ksui-sync-row-conflict{background:var(--ks-danger-bg,rgba(239,68,68,0.12));box-shadow:inset 3px 0 0 var(--ks-danger,#ef4444);}
.ksui-sync-row-synced{background:transparent;box-shadow:none;}
`;

export type SyncRowState = "pending" | "syncing" | "failed" | "conflict" | "synced";

const STATE_CLASS_MAP: Record<SyncRowState, string> = {
  pending: "ksui-sync-row-pending",
  syncing: "ksui-sync-row-syncing",
  failed: "ksui-sync-row-failed",
  conflict: "ksui-sync-row-conflict",
  synced: "ksui-sync-row-synced",
};

/**
 * Returns consistent theme-tokenized row classes for offline sync states.
 */
export function syncRowClass(state: SyncRowState): string {
  injectCSS(STYLE_ID, CSS);
  return STATE_CLASS_MAP[state] ?? STATE_CLASS_MAP.synced;
}
