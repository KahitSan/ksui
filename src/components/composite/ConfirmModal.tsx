import { Show, type JSX } from "solid-js";
import Modal, { ModalBody, ModalFooter, type ModalSize, type ModalTone } from "../base/Modal";
import ModalHeader from "../base/ModalHeader";
import Button from "../base/Button";
import FormErrorBanner from "../base/FormErrorBanner";

export interface ConfirmModalProps {
  /** Controls visibility of the modal. */
  open: boolean;
  /** Static modal title naming the action and target record. */
  title: string;
  /** Description text or renderer explaining what will change. */
  description?: string | (() => JSX.Element);
  /** Visual tone: `"danger"` tints the dialog and confirm button. Default `"default"`. */
  tone?: ModalTone;
  /** Label for the confirm action button. Default `"Confirm"`. */
  confirmLabel?: string;
  /** Label for the cancel button. Default `"Cancel"`. */
  cancelLabel?: string;
  /** Disables actions and prevents dismissal while the confirm request is in flight. */
  loading?: boolean;
  /** Disables the confirm button independently of `loading`. */
  disabled?: boolean;
  /** Optional modal-level error banner shown inside the body. */
  error?: string | null;
  /** Dialog size preset. Default `"sm"`. */
  size?: ModalSize;
  /** Called when the user cancels or dismisses the modal. */
  onClose: () => void;
  /** Called when the user clicks the confirm button. */
  onConfirm: () => void | Promise<void>;
  /** Optional test ID applied to the body wrapper. */
  testId?: string;
}

/**
 * Declarative confirmation modal composed from `Modal`, `ModalHeader`, `ModalBody`, `ModalFooter`, and `Button`.
 */
export default function ConfirmModal(props: ConfirmModalProps): JSX.Element {
  const tone = (): ModalTone => props.tone ?? "default";
  const isDanger = () => tone() === "danger";

  return (
    <Show when={props.open}>
      <Modal
        onClose={() => {
          if (!props.loading) props.onClose();
        }}
        size={props.size ?? "sm"}
        tone={tone()}
        dismissable={!props.loading}
        ariaLabel={props.title}
      >
        <ModalHeader
          title={props.title}
          onClose={() => {
            if (!props.loading) props.onClose();
          }}
        />
        <ModalBody>
          <div
            data-testid={props.testId ?? "confirm-modal"}
            style={{ display: "flex", "flex-direction": "column", gap: "0.75rem" }}
          >
            <Show when={props.description !== undefined}>
              {typeof props.description === "function" ? (
                props.description()
              ) : (
                <p
                  style={{
                    margin: 0,
                    "font-size": "0.875rem",
                    "line-height": "1.375rem",
                    color: "var(--ks-fg-muted,#a1a1aa)",
                  }}
                >
                  {props.description}
                </p>
              )}
            </Show>
            <Show when={props.error}>
              {(err) => <FormErrorBanner message={err()} />}
            </Show>
          </div>
        </ModalBody>
        <ModalFooter>
          <Button
            type="button"
            intent="secondary"
            variant="ghost"
            disabled={props.loading}
            onClick={props.onClose}
          >
            {props.cancelLabel ?? "Cancel"}
          </Button>
          <Button
            type="button"
            intent={isDanger() ? "danger" : "primary"}
            variant="clip1"
            disabled={Boolean(props.loading || props.disabled)}
            onClick={() => void props.onConfirm()}
          >
            {props.loading ? "Working..." : (props.confirmLabel ?? "Confirm")}
          </Button>
        </ModalFooter>
      </Modal>
    </Show>
  );
}
