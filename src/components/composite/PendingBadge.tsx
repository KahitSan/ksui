import StatusPill from "../base/StatusPill";

/** Marks a row whose edit waits on the device. Put it next to the row's own status. */
export default function PendingBadge() {
  return <StatusPill label="Not synced yet" tone="neutral" />;
}
