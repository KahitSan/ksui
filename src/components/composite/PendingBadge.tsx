import SyncStatusIcon from "../base/SyncStatusIcon";

/** Marks a row whose edit waits on the device. Prefer `SyncStatusIcon` with the change's state. */
export default function PendingBadge() {
  return <SyncStatusIcon state="waiting" />;
}
