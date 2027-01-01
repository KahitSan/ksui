import { onCleanup, type Accessor } from "solid-js";
import { createSafeQuery } from "../../utils/safe-query";
import type { PendingChange } from "./OfflinePending";

interface OfflineHandle {
  changes(plugin: string): Promise<PendingChange[]>;
  on(cb: () => void): () => void;
}

function handle(): OfflineHandle | undefined {
  return typeof window === "undefined"
    ? undefined
    : (window as unknown as { __ksOffline?: OfflineHandle }).__ksOffline;
}

/**
 * This plugin's changes that wait on the device, kept current as they upload.
 * Use it to show waiting rows in a list with `SyncStatusIcon`. Empty outside a host.
 */
export function createPendingChanges(plugin: Accessor<string> | string): Accessor<PendingChange[]> {
  const name = typeof plugin === "string" ? () => plugin : plugin;
  const query = createSafeQuery(
    () => name() || null,
    async (p) => (await handle()?.changes(p).catch(() => [])) ?? [],
    { initialValue: [], dedupeInFlight: false },
  );
  // The host may set its handle after this list mounts; subscribe on first use too.
  let stop = handle()?.on(() => void query.refetch());
  const ensure = () => {
    if (!stop) stop = handle()?.on(() => void query.refetch());
  };
  onCleanup(() => stop?.());
  return () => {
    ensure();
    return query.data() ?? [];
  };
}

/** Changes that edit an existing row, keyed by the row ref the plugin sent with the save. */
export function pendingByRef(changes: readonly PendingChange[]): Map<string, PendingChange> {
  const map = new Map<string, PendingChange>();
  for (const c of changes) if (c.ref && c.kind !== "create") map.set(c.ref, c);
  return map;
}

/** New records that exist only on this device, newest first. */
export function pendingCreates(changes: readonly PendingChange[]): PendingChange[] {
  return changes.filter((c) => c.kind === "create");
}
