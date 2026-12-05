import { For, createMemo } from "solid-js";
import ExistingAttachmentTile, {
  type ExistingAttachment,
} from "../base/ExistingAttachmentTile";

export type SavedAttachmentRawHref = (
  attachment: ExistingAttachment
) => string | undefined;

export default function TransactionSavedAttachments(props: {
  attachments?: ExistingAttachment[];
  rawHref?: SavedAttachmentRawHref;
  onDelete?: (attachmentId: number) => Promise<void> | void;
}) {
  return (
    <For each={props.attachments ?? []}>
      {(att) => {
        // Memo: an unchanged route must not make the tile download again.
        const rawHref = createMemo(() => props.rawHref?.(att));
        return (
          <ExistingAttachmentTile
            attachment={att}
            rawHref={rawHref()}
            testId="transaction-form-existing-attachment"
            onDelete={props.onDelete}
          />
        );
      }}
    </For>
  );
}
