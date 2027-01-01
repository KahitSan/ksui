import { For, Show, onCleanup } from "solid-js";
import { createSafeQuery } from "../../utils/safe-query";
import StatusPill, { type StatusTone } from "../base/StatusPill";

/** One change the host keeps on this device, as `window.__ksOffline.changes()` returns it. */
export interface PendingChange {
  id: string;
  action: string;
  status: "pending" | "sending" | "failed" | "conflict";
  ref?: string;
  label?: string;
  kind?: "create" | "edit";
  error?: string;
  createdAt?: string;
  /** Values the list shows for this record while it waits: what the person entered (new values for an edit). */
  row?: Record<string, unknown>;
}

interface OfflineHandle {
  changes(plugin: string): Promise<PendingChange[]>;
  on(cb: () => void): () => void;
}

const STATE: Record<PendingChange["status"], { label: string; tone: StatusTone }> = {
  pending: { label: "Not synced yet", tone: "neutral" },
  sending: { label: "Sending", tone: "info" },
  failed: { label: "Needs you", tone: "danger" },
  conflict: { label: "Needs you", tone: "danger" },
};

function handle(): OfflineHandle | undefined {
  return typeof window === "undefined"
    ? undefined
    : (window as unknown as { __ksOffline?: OfflineHandle }).__ksOffline;
}

export interface OfflinePendingProps {
  /** The plugin name, as in its manifest. Only this plugin's changes show. */
  plugin: string;
  /** Opens the host's save queue, where the user can retry, discard or choose. */
  queueHref?: string;
  class?: string;
}

/**
 * A strip above a list: the new records and edits of this plugin that wait on the device.
 * It reads the host handle, so it survives a reload and works offline. It renders nothing
 * when nothing waits, and nothing at all outside the host.
 */
export default function OfflinePending(props: OfflinePendingProps) {
  const query = createSafeQuery(
    () => props.plugin || null,
    async (plugin) => (await handle()?.changes(plugin).catch(() => [])) ?? [],
    { initialValue: [], dedupeInFlight: false },
  );
  const stop = handle()?.on(() => void query.refetch());
  onCleanup(() => stop?.());
  const changes = () => query.data() ?? [];

  return (
    <Show when={changes().length > 0}>
      <div
        data-testid="offline-pending"
        role="status"
        class={`rounded-lg border border-dashed border-[var(--ks-border-strong,#3f3f46)] bg-[var(--ks-surface-raised,#1a1a1a)] px-3 py-2 ${props.class ?? ""}`}
      >
        <p class="text-[12px] text-[var(--ks-fg-muted,#a1a1aa)]">
          {changes().length} saved on this device, not synced yet.{" "}
          <Show when={props.queueHref}>
            <a class="underline underline-offset-2" href={props.queueHref}>
              Open the save queue
            </a>
          </Show>
        </p>
        <ul class="mt-1 divide-y divide-[var(--ks-border,rgba(39,39,42,0.5))]">
          <For each={changes()}>
            {(c) => (
              <li class="flex flex-wrap items-center gap-x-3 gap-y-1 py-1.5 text-[13px] text-[var(--ks-fg,#ffffff)]">
                <span class="min-w-0 flex-1 truncate">
                  {c.label ?? c.ref ?? c.action.replace(/[._-]+/g, " ")}
                </span>
                <StatusPill label={STATE[c.status].label} tone={STATE[c.status].tone} />
                <Show when={c.error}>
                  <span class="basis-full text-[12px] text-[var(--ks-danger-fg,#f87171)]">
                    {c.error}
                  </span>
                </Show>
              </li>
            )}
          </For>
        </ul>
      </div>
    </Show>
  );
}
