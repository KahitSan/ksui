import { createEffect, createSignal, For, Show, untrack, type JSX } from "solid-js";
import Check from "../../icons/check";
import ChevronRight from "../../icons/chevron-right";
import LockKeyhole from "../../icons/lock-keyhole";
import TriangleAlert from "../../icons/triangle-alert";
import X from "../../icons/x";
import { injectCSS } from "../../utils/inject-css";
import Button from "../base/Button";
import FormErrorBanner from "../base/FormErrorBanner";
import FormField from "../base/FormField";
import Modal, { ModalBody, ModalFooter } from "../base/Modal";
import ModalHeader from "../base/ModalHeader";

const STYLE_ID = "ksui-locked-tool-field-style";
const STYLE_CSS = `
.ksui-locked-tool{display:flex;align-items:stretch;gap:0.25rem;width:100%;min-width:0;border:1px dashed var(--ksui-locked-tool-border,var(--ks-border-strong,#3f3f46));border-radius:0.5rem;background:var(--ksui-locked-tool-bg,var(--ks-overlay-surface,#18181b));transition:border-color .15s ease;}
.ksui-locked-tool:hover,.ksui-locked-tool:focus-within{border-color:var(--ksui-locked-tool-border-hover,var(--ks-accent,#fbbf24));}
.ksui-locked-tool__trigger{flex:1 1 auto;min-width:0;display:flex;align-items:flex-start;gap:0.625rem;padding:0.5625rem 0.625rem;border:0;border-radius:0.4375rem;background:transparent;color:var(--ksui-locked-tool-fg,var(--ks-fg,#ffffff));text-align:left;cursor:pointer;}
.ksui-locked-tool__trigger:focus-visible{outline:2px solid var(--ksui-locked-tool-focus,var(--ks-focus-ring,#c9a961));outline-offset:-2px;}
.ksui-locked-tool__icon{flex:none;margin-top:0.125rem;color:var(--ksui-locked-tool-accent,var(--ks-accent,#fbbf24));display:inline-flex;align-items:center;justify-content:center;}
.ksui-locked-tool__copy{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:0.125rem;}
.ksui-locked-tool__head{display:flex;align-items:center;flex-wrap:wrap;gap:0.375rem;line-height:1.25;}
.ksui-locked-tool__name{font-size:0.8125rem;font-weight:600;color:var(--ksui-locked-tool-fg,var(--ks-fg,#ffffff));}
.ksui-locked-tool__cue{display:inline-flex;align-items:center;gap:0.125rem;font-size:0.75rem;font-weight:500;color:var(--ksui-locked-tool-accent,var(--ks-accent,#fbbf24));}
.ksui-locked-tool__cue-arrow{transition:transform .15s ease;}
.ksui-locked-tool__trigger:hover .ksui-locked-tool__cue-arrow,.ksui-locked-tool__trigger:focus-visible .ksui-locked-tool__cue-arrow{transform:translateX(2px);}
.ksui-locked-tool__benefit{font-size:0.75rem;line-height:1.35;color:var(--ksui-locked-tool-muted,var(--ks-fg-muted,#a1a1aa));}
.ksui-locked-tool__dismiss{flex:none;align-self:flex-start;margin:0.375rem 0.375rem 0 0;width:1.75rem;height:1.75rem;display:inline-flex;align-items:center;justify-content:center;border:0;border-radius:0.375rem;background:transparent;color:var(--ksui-locked-tool-muted,var(--ks-fg-muted,#a1a1aa));cursor:pointer;transition:color .15s ease,background-color .15s ease;}
.ksui-locked-tool__dismiss:hover{color:var(--ksui-locked-tool-fg,var(--ks-fg,#ffffff));background:color-mix(in srgb,var(--ks-border,rgba(39,39,42,0.5)) 55%,transparent);}
.ksui-locked-tool__dismiss:focus-visible{outline:2px solid var(--ksui-locked-tool-focus,var(--ks-focus-ring,#c9a961));outline-offset:1px;}
.ksui-locked-tool__dialog-body{display:flex;flex-direction:column;gap:1rem;}
.ksui-locked-tool__preview-benefit{margin:0;font-size:0.875rem;line-height:1.5;color:var(--ksui-locked-tool-fg,var(--ks-fg,#ffffff));}
.ksui-locked-tool__preview-media{overflow:hidden;border:1px solid var(--ks-border,rgba(39,39,42,0.5));border-radius:0.5rem;background:var(--ks-overlay-surface,#18181b);line-height:0;}
.ksui-locked-tool__preview-stage{border:1px solid var(--ks-border,rgba(39,39,42,0.5));border-radius:0.5rem;padding:0.75rem;background:var(--ks-overlay-surface,#18181b);}
.ksui-locked-tool__highlights{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:0.5rem;}
.ksui-locked-tool__highlight{display:flex;align-items:flex-start;gap:0.5rem;font-size:0.8125rem;line-height:1.4;color:var(--ksui-locked-tool-muted,var(--ks-fg-muted,#a1a1aa));}
.ksui-locked-tool__highlight-icon{flex:none;margin-top:0.125rem;color:var(--ksui-locked-tool-accent,var(--ks-accent,#fbbf24));}
.ksui-locked-tool__note{display:flex;align-items:flex-start;gap:0.5rem;margin:0;padding:0.625rem 0.75rem;border:1px solid var(--ksui-locked-tool-warning-border,color-mix(in srgb,var(--ks-warning,#f59e0b) 35%,transparent));border-radius:0.5rem;font-size:0.8125rem;line-height:1.45;color:var(--ksui-locked-tool-warning-fg,var(--ks-warning-fg,#fbbf24));background:var(--ksui-locked-tool-warning-bg,color-mix(in srgb,var(--ks-warning,#f59e0b) 10%,transparent));}
.ksui-locked-tool__note-icon{flex:none;margin-top:0.125rem;color:var(--ksui-locked-tool-warning-fg,var(--ks-warning-fg,#fbbf24));}
@media (prefers-reduced-motion:reduce){.ksui-locked-tool,.ksui-locked-tool__cue-arrow,.ksui-locked-tool__dismiss{transition:none;}.ksui-locked-tool__trigger:hover .ksui-locked-tool__cue-arrow,.ksui-locked-tool__trigger:focus-visible .ksui-locked-tool__cue-arrow{transform:none;}}
`;

function readHidden(key: string | undefined): boolean {
  if (!key || typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

function writeHidden(key: string | undefined): void {
  if (!key || typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, "1");
  } catch {
    /* ignore storage errors in restricted contexts */
  }
}

export interface LockedToolFieldProps {
  /** Optional form field label; hides together with the prompt when dismissed. */
  label?: string;
  /** Name of the locked feature shown in the row and preview dialog. */
  toolName: string;
  /** Short concrete benefit explaining what unlocking the feature adds. */
  benefit: string;
  /** Optional custom borderless icon renderer (defaults to LockKeyhole). */
  icon?: () => JSX.Element;
  /** Optional flush media slot (e.g. looping demo video + poster) rendered inside the preview dialog. */
  previewMedia?: () => JSX.Element;
  /** Optional compact preview block rendered inside the preview dialog. */
  preview?: () => JSX.Element;
  /** Optional bulleted highlights shown in the preview dialog. */
  highlights?: string[];
  /** Whether the current user can turn the feature on directly. */
  canEnable?: boolean;
  /** Primary button label when `canEnable` is true. Defaults to `Turn on ${toolName}`. */
  enableLabel?: string;
  /** Handler invoked when an eligible user clicks the enable action. */
  onEnable?: () => void | Promise<void>;
  /** Calm guidance shown in the preview dialog when `canEnable` is false. */
  nonAdminHint?: string;
  /** Persistence key for localStorage so dismissal sticks across reloads. */
  storageKey?: string;
  /** Optional callback fired when the user hides the prompt. */
  onDismiss?: () => void;
  /** Inline action cue label. Defaults to "Preview". */
  previewLabel?: string;
  /** Base `data-testid` for the container and sub-controls. */
  testId?: string;
}

/**
 * Inviting locked-feature placeholder for an optional disabled module.
 * Opens a benefit preview dialog on click and lets users hide the prompt persistently.
 */
export default function LockedToolField(props: LockedToolFieldProps): JSX.Element {
  injectCSS(STYLE_ID, STYLE_CSS);

  const [hidden, setHidden] = createSignal(untrack(() => readHidden(props.storageKey)));
  const [open, setOpen] = createSignal(false);
  const [enabling, setEnabling] = createSignal(false);
  const [enableError, setEnableError] = createSignal("");

  createEffect(() => {
    setHidden(readHidden(props.storageKey));
  });

  const close = () => {
    if (enabling()) return;
    setOpen(false);
    setEnableError("");
  };

  const dismiss = () => {
    writeHidden(props.storageKey);
    setHidden(true);
    setOpen(false);
    props.onDismiss?.();
  };

  const handleEnable = async () => {
    if (!props.onEnable || enabling()) return;
    setEnabling(true);
    setEnableError("");
    try {
      await props.onEnable();
      setOpen(false);
    } catch (caught) {
      setEnableError(
        caught instanceof Error ? caught.message : `Could not turn on ${props.toolName}.`
      );
    } finally {
      setEnabling(false);
    }
  };

  const baseId = () => props.testId ?? "locked-tool-field";

  const row = () => (
    <div class="ksui-locked-tool" data-testid={baseId()}>
      <button
        type="button"
        class="ksui-locked-tool__trigger"
        data-testid={`${baseId()}-trigger`}
        data-state={open() ? "open" : "closed"}
        aria-haspopup="dialog"
        aria-expanded={open()}
        onClick={() => {
          setEnableError("");
          setOpen(true);
        }}
      >
        <span class="ksui-locked-tool__icon" aria-hidden="true">
          {props.icon ? props.icon() : <LockKeyhole size={15} />}
        </span>
        <span class="ksui-locked-tool__copy">
          <span class="ksui-locked-tool__head">
            <span class="ksui-locked-tool__name">{props.toolName}</span>
            <span class="ksui-locked-tool__cue">
              <span>{props.previewLabel ?? "Preview"}</span>
              <ChevronRight size={12} class="ksui-locked-tool__cue-arrow" aria-hidden="true" />
            </span>
          </span>
          <span class="ksui-locked-tool__benefit">{props.benefit}</span>
        </span>
      </button>
      <button
        type="button"
        class="ksui-locked-tool__dismiss"
        data-testid={`${baseId()}-dismiss`}
        aria-label={`Hide ${props.toolName} suggestion`}
        title={`Hide ${props.toolName}`}
        onClick={dismiss}
      >
        <X size={14} aria-hidden="true" />
      </button>
    </div>
  );

  return (
    <Show when={!hidden()}>
      <Show when={props.label} fallback={row()}>
        <FormField label={props.label!}>{row()}</FormField>
      </Show>
      <Show when={open()}>
        <Modal
          variant="default"
          size="md"
          dismissable={!enabling()}
          onClose={close}
          ariaLabel={`${props.toolName} preview`}
        >
          <ModalHeader title={`Unlock ${props.toolName}`} onClose={close} />
          <ModalBody class="ksui-locked-tool__dialog-body" data-testid={`${baseId()}-dialog-body`}>
            <FormErrorBanner message={enableError()} />
            <p class="ksui-locked-tool__preview-benefit">{props.benefit}</p>
            <Show when={props.previewMedia}>
              <div class="ksui-locked-tool__preview-media" data-testid={`${baseId()}-preview-media`}>
                {props.previewMedia!()}
              </div>
            </Show>
            <Show when={props.preview}>
              <div class="ksui-locked-tool__preview-stage" data-testid={`${baseId()}-preview`}>
                {props.preview!()}
              </div>
            </Show>
            <Show when={(props.highlights?.length ?? 0) > 0}>
              <ul class="ksui-locked-tool__highlights">
                <For each={props.highlights}>
                  {(item) => (
                    <li class="ksui-locked-tool__highlight">
                      <Check size={14} class="ksui-locked-tool__highlight-icon" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  )}
                </For>
              </ul>
            </Show>
            <Show when={!props.canEnable}>
              <div
                class="ksui-locked-tool__note"
                role="status"
                data-tone="warning"
                data-testid={`${baseId()}-non-admin-hint`}
              >
                <TriangleAlert size={15} class="ksui-locked-tool__note-icon" aria-hidden="true" />
                <span>{props.nonAdminHint ?? "Ask an administrator to turn on this feature."}</span>
              </div>
            </Show>
          </ModalBody>
          <ModalFooter>
            <Button intent="secondary" variant="ghost" onClick={close} disabled={enabling()}>
              Close
            </Button>
            <Show when={props.canEnable && props.onEnable}>
              <Button
                intent="primary"
                variant="clip1"
                data-testid={`${baseId()}-enable`}
                onClick={() => void handleEnable()}
                disabled={enabling()}
              >
                {enabling()
                  ? "Turning on…"
                  : (props.enableLabel ?? `Turn on ${props.toolName}`)}
              </Button>
            </Show>
          </ModalFooter>
        </Modal>
      </Show>
    </Show>
  );
}
