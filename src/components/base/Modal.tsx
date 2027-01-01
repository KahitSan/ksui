// Self-contained modal dialog. Promoted into ksui from the former host kit so
// the library no longer depends on the host UI kit: ImageCropper (the only
// in-library consumer) now imports Modal from here.
//
// Like Button/ProgressBar, ksui publishes no sidecar .css — the styles are
// injected once per page via a runtime <style> tag and referenced with plain,
// unscoped `ksui-modal-*` class names, so the component carries no Tailwind or
// host-brand-class dependency. Surface/border colors read from CSS custom
// properties (`--ksui-modal-bg`, `--ksui-modal-border`) with dark-friendly
// fallbacks, so a consumer can retint without forking the component.
//
// Lifecycle matches the original: mount === open, unmount === closed (wrap in
// `<Show when={…}>`). The default variant uses the native <dialog> element
// (top-layer rendering, native ::backdrop, browser Escape + focus trap); the
// sheet variant uses a <div> overlay so child popovers Portaled into
// document.body still compose above the backdrop via z-index.

import { ErrorBoundary, JSX, Suspense, onCleanup, onMount, splitProps } from "solid-js";
import { Portal } from "solid-js/web";
import { lockPullToRefresh, unlockPullToRefresh, useFocusTrap } from "../../utils/dom";
import { injectCSS } from "../../utils/inject-css";
import { formatLoadError } from "../../utils/load-error";
import { ModalLayerProvider } from "../../utils/modal-layer";

export type ModalSize = "sm" | "md" | "lg" | "xl" | "2xl" | "3xl" | "5xl" | "7xl";
export type ModalTone = "default" | "danger";

const SIZE_MAX_WIDTH: Record<ModalSize, string> = {
  sm: "24rem",
  md: "28rem",
  lg: "32rem",
  xl: "36rem",
  "2xl": "42rem",
  "3xl": "48rem",
  "5xl": "64rem",
  "7xl": "80rem",
};

const STYLE_ID = "ksui-modal-style";
// Backdrops read --ks-overlay (§6a named exception); card surface/border keep
// the old --ksui-modal-* name as the live read-point, per §1.4's direction,
// now falling through to the new token before the dark literal.
const STYLE_CSS = `
.ksui-modal-dialog{box-sizing:border-box;position:fixed;inset:0;z-index:50;background:transparent;color:var(--ks-fg,#ffffff);padding:0;margin:0;max-width:none;max-height:none;width:100vw;height:100vh;border:0;}
.ksui-modal-dialog[open]{display:flex;align-items:center;justify-content:center;padding:1rem;}
.ksui-modal-dialog::backdrop{background:var(--ks-overlay, rgba(0,0,0,0.7));backdrop-filter:blur(4px);}
.ksui-modal-sheet-overlay{position:fixed;inset:0;z-index:50;display:flex;align-items:flex-end;justify-content:center;color:var(--ks-fg,#ffffff);}
@media (min-width:640px){.ksui-modal-sheet-overlay{align-items:center;padding:1rem;}}
.ksui-modal-sheet-backdrop{position:absolute;inset:0;background:var(--ks-overlay, rgba(0,0,0,0.7));backdrop-filter:blur(6px);}
.ksui-modal-card{position:relative;z-index:10;width:100%;display:flex;flex-direction:column;background:var(--ksui-modal-bg,var(--ks-overlay-surface,#18181b));color:var(--ksui-modal-fg,inherit);border:1px solid var(--ksui-modal-border,var(--ks-border-strong,#3f3f46));border-radius:0.75rem;padding:1rem;box-shadow:var(--ksui-modal-shadow,var(--ks-shadow-lg,0 12px 32px rgba(0,0,0,0.6)));max-height:90vh;overflow-x:hidden;overflow-y:auto;outline:none;}
.ksui-modal-card.danger{border-color:var(--ksui-modal-border-danger,rgba(239,68,68,0.3));}
.ksui-modal-sheet-card{position:relative;z-index:10;width:100%;background:var(--ksui-modal-bg,var(--ks-overlay-surface,#18181b));color:var(--ksui-modal-fg,inherit);border:1px solid var(--ksui-modal-border,var(--ks-border-strong,#3f3f46));box-shadow:var(--ksui-modal-shadow,var(--ks-shadow-lg,0 12px 32px rgba(0,0,0,0.6)));max-height:92vh;overflow:hidden;overscroll-behavior:contain;outline:none;}
.ksui-modal-sheet-card.danger{border-color:var(--ksui-modal-border-danger,rgba(239,68,68,0.3));}
@media (min-width:640px){.ksui-modal-sheet-card{width:auto;border-radius:0.75rem;max-height:88vh;}}
.ksui-modal-card.ksui-modal-card--flush,.ksui-modal-card:has(.ksui-modal-body),.ksui-modal-card:has(.ksui-modal-footer){padding:0;overflow:hidden;}
.ksui-modal-body{flex:1 1 auto;min-height:0;overflow-x:hidden;overflow-y:auto;padding:1rem;}
.ksui-modal-footer{display:flex;flex:none;align-items:center;justify-content:flex-end;gap:0.5rem;padding:0.75rem 1rem;border-top:1px solid var(--ksui-modal-footer-border,var(--ks-border,rgba(39,39,42,0.5)));}
.ksui-modal-suspense{display:flex;flex-direction:column;gap:0.75rem;padding:1rem;background:var(--ksui-modal-bg,var(--ks-overlay-surface,#18181b));}
.ksui-modal-card:not(.ksui-modal-card--flush):not(:has(.ksui-modal-body)):not(:has(.ksui-modal-footer))>.ksui-modal-suspense{padding:0;}
.ksui-modal-suspense-bar{height:0.875rem;border-radius:0.375rem;background:var(--ks-surface-raised,#1a1a1a);animation:ksui-modal-pulse 1.5s cubic-bezier(0.4,0,0.6,1) infinite;}
.ksui-modal-suspense-bar--title{height:1.25rem;width:45%;}
.ksui-modal-suspense-bar--wide{width:100%;}
.ksui-modal-suspense-bar--mid{width:78%;}
.ksui-modal-suspense-bar--short{width:55%;}
.ksui-modal-error{display:flex;flex-direction:column;gap:0.75rem;padding:1rem;background:var(--ksui-modal-bg,var(--ks-overlay-surface,#18181b));color:var(--ks-fg,#ffffff);}
.ksui-modal-error-banner{display:flex;flex-direction:column;gap:0.5rem;padding:0.75rem;border-radius:0.5rem;border:1px solid var(--ks-danger-border,color-mix(in srgb,var(--ks-danger,#ef4444) 30%,transparent));background:var(--ks-danger-bg,rgba(239,68,68,0.12));color:var(--ks-danger-fg,#f87171);font-size:0.875rem;line-height:1.25rem;}
.ksui-modal-error-actions{display:flex;justify-content:flex-end;gap:0.5rem;}
.ksui-modal-error-retry{border:1px solid var(--ks-border-strong,#3f3f46);background:var(--ks-surface-raised,#1a1a1a);color:var(--ks-fg,#ffffff);border-radius:0.375rem;padding:0.375rem 0.75rem;font-size:0.75rem;font-weight:500;cursor:pointer;}
.ksui-modal-error-retry:hover{background:color-mix(in srgb,var(--ks-fg,#ffffff) 8%,transparent);}
.ksui-modal-error-retry:focus-visible{outline:2px solid var(--ks-focus-ring,#c9a961);outline-offset:1px;}
@keyframes ksui-modal-pulse{0%,100%{opacity:1;}50%{opacity:0.45;}}
@media (prefers-reduced-motion:reduce){.ksui-modal-suspense-bar{animation:none;}}
`;

export function ModalBodySkeleton(): JSX.Element {
  return (
    <div
      class="ksui-modal-suspense"
      role="status"
      aria-busy="true"
      aria-label="Loading"
      data-testid="modal-suspense-fallback"
    >
      <div class="ksui-modal-suspense-bar ksui-modal-suspense-bar--title" />
      <div class="ksui-modal-suspense-bar ksui-modal-suspense-bar--wide" />
      <div class="ksui-modal-suspense-bar ksui-modal-suspense-bar--mid" />
      <div class="ksui-modal-suspense-bar ksui-modal-suspense-bar--short" />
    </div>
  );
}

function ModalErrorFallback(props: {
  error: unknown;
  reset: () => void;
  onClose: () => void;
}): JSX.Element {
  const message = () => formatLoadError(props.error) || "Unable to render this dialog content.";
  return (
    <div class="ksui-modal-error" role="alert" data-testid="modal-error-fallback">
      <div class="ksui-modal-error-banner">
        <span>{message()}</span>
      </div>
      <div class="ksui-modal-error-actions">
        <button type="button" class="ksui-modal-error-retry" onClick={props.onClose}>
          Close
        </button>
        <button type="button" class="ksui-modal-error-retry" onClick={props.reset}>
          Retry
        </button>
      </div>
    </div>
  );
}

export interface ModalProps {
  /** Fired on Escape, backdrop click, or any other dismissal trigger. */
  onClose: () => void;
  /** When false, Escape and backdrop clicks are ignored. Defaults to true. */
  dismissable?: boolean;
  /** "default" is a centered native-<dialog> card; "sheet" is a bottom-sheet <div> overlay. */
  variant?: "default" | "sheet";
  /** Outer card max width. Defaults to "lg" (default variant) / "3xl" (sheet). */
  size?: ModalSize;
  /** Border tint. "danger" for destructive confirms. Defaults to "default". */
  tone?: ModalTone;
  /** Card padding mode. Defaults to "default" (1rem, automatically 0 when ModalBody/ModalFooter are used). */
  padding?: "default" | "none";
  /** Optional accessible name for the dialog. */
  ariaLabel?: string;
  /** Optional local Suspense fallback so suspended modal children never blank the parent page. */
  suspenseFallback?: JSX.Element;
  /** Optional local ErrorBoundary fallback for errors thrown inside modal content. */
  errorFallback?: (error: unknown, reset: () => void) => JSX.Element;
  children: JSX.Element;
}

export interface ModalBodyProps {
  children: JSX.Element;
  class?: string;
  "data-testid"?: string;
}

export function ModalBody(props: ModalBodyProps): JSX.Element {
  injectCSS(STYLE_ID, STYLE_CSS);
  return (
    <div
      data-testid={props["data-testid"]}
      class={props.class ? `ksui-modal-body ${props.class}` : "ksui-modal-body"}
    >
      {props.children}
    </div>
  );
}

export interface ModalFooterProps {
  children: JSX.Element;
  class?: string;
  "data-testid"?: string;
}

export function ModalFooter(props: ModalFooterProps): JSX.Element {
  injectCSS(STYLE_ID, STYLE_CSS);
  return (
    <footer
      data-testid={props["data-testid"]}
      class={props.class ? `ksui-modal-footer ${props.class}` : "ksui-modal-footer"}
    >
      {props.children}
    </footer>
  );
}

type LocalProps = Omit<ModalProps, "variant">;

export function Modal(props: ModalProps): JSX.Element {
  injectCSS(STYLE_ID, STYLE_CSS);
  const [local] = splitProps(props, [
    "onClose",
    "dismissable",
    "size",
    "tone",
    "padding",
    "ariaLabel",
    "suspenseFallback",
    "errorFallback",
    "children",
  ]);
  // Variant is read once at mount; call sites pick it statically.
  if (props.variant === "sheet") return SheetModal(local, props.size);
  return DialogModal(local);
}

const FOCUSABLE_SELECTOR =
  'input:not([type="hidden"]):not([disabled]), textarea:not([disabled]), select:not([disabled]), button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])';
const TEXT_INPUT_SELECTOR =
  'input:not([type="hidden"]):not([disabled]), textarea:not([disabled]), select:not([disabled])';

function captureActiveElement(): HTMLElement | null {
  if (typeof document === "undefined") return null;
  const active = document.activeElement;
  if (active instanceof HTMLElement && active !== document.body && active !== document.documentElement) {
    return active;
  }
  return null;
}

function restoreFocus(el: HTMLElement | null): void {
  if (!el || !el.isConnected || typeof el.focus !== "function") return;
  try {
    el.focus();
  } catch {
    // Element may have become hidden or unfocusable while the modal was open.
  }
}

function isVisibleElement(el: HTMLElement): boolean {
  if (el.hidden) return false;
  if (typeof getComputedStyle === "function" && getComputedStyle(el).display === "none") return false;
  return true;
}

/**
 * Move initial modal focus to `[data-autofocus]`, the first visible form control
 * inside `.ksui-modal-body` (or the card), or the card container (`tabIndex=-1`).
 * Never auto-focus header buttons (info tooltips or close X) on open.
 */
function focusInitialModalTarget(card: HTMLElement): void {
  const marker = card.querySelector<HTMLElement>("[data-autofocus]");
  if (marker) {
    if (marker.matches(FOCUSABLE_SELECTOR) && isVisibleElement(marker)) {
      marker.focus();
      return;
    }
    const inner = Array.from(marker.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).find(isVisibleElement);
    if (inner) {
      inner.focus();
      return;
    }
  }
  const body = card.querySelector<HTMLElement>(".ksui-modal-body");
  const input =
    Array.from(body?.querySelectorAll<HTMLElement>(TEXT_INPUT_SELECTOR) ?? []).find(isVisibleElement) ??
    Array.from(card.querySelectorAll<HTMLElement>(TEXT_INPUT_SELECTOR)).find(isVisibleElement);
  if (input) {
    input.focus();
    return;
  }
  card.focus({ preventScroll: true });
}

function isModalDialog(el: HTMLDialogElement): boolean {
  try {
    return el.matches(":modal");
  } catch {
    return true;
  }
}

function ModalContentBoundary(props: {
  suspenseFallback?: JSX.Element;
  errorFallback?: (error: unknown, reset: () => void) => JSX.Element;
  onClose: () => void;
  children: JSX.Element;
}): JSX.Element {
  return (
    <ErrorBoundary
      fallback={(err, reset) =>
        props.errorFallback ? (
          props.errorFallback(err, reset)
        ) : (
          <ModalErrorFallback error={err} reset={reset} onClose={props.onClose} />
        )
      }
    >
      <Suspense
        fallback={
          props.suspenseFallback !== undefined ? props.suspenseFallback : <ModalBodySkeleton />
        }
      >
        {props.children}
      </Suspense>
    </ErrorBoundary>
  );
}

function DialogModal(local: LocalProps): JSX.Element {
  let dialogEl: HTMLDialogElement | undefined;
  let cardEl: HTMLDivElement | undefined;
  let previouslyFocused: HTMLElement | null = captureActiveElement();

  lockPullToRefresh();
  onCleanup(unlockPullToRefresh);

  onMount(() => {
    if (!dialogEl) return;
    if (!dialogEl.open) {
      // Snapshot right before showModal() so native focus transfer never hides the real trigger.
      previouslyFocused = captureActiveElement() ?? previouslyFocused;
      try {
        dialogEl.showModal();
      } catch {
        // showModal throws if already open or detached; harmless to ignore.
      }
    }
    if (cardEl) focusInitialModalTarget(cardEl);
  });

  onCleanup(() => {
    if (dialogEl?.open) dialogEl.close();
    const triggerToRestore = previouslyFocused;
    previouslyFocused = null;
    queueMicrotask(() => {
      for (const el of document.querySelectorAll<HTMLDialogElement>("dialog[open]")) {
        if (el !== dialogEl && el.isConnected && !isModalDialog(el)) {
          try {
            el.close();
            el.showModal();
          } catch {
            // detached, or showModal disallowed; skip it.
          }
        }
      }
      // Restore after close() and top-layer re-promotion lift inertness on the trigger.
      restoreFocus(triggerToRestore);
    });
  });

  const handleCancel = (e: Event) => {
    e.preventDefault();
    if (local.dismissable === false) return;
    local.onClose();
  };
  const handleBackdropClick = (e: MouseEvent) => {
    if (local.dismissable === false) return;
    if (e.target === dialogEl) local.onClose();
  };

  return (
    <Portal>
      {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions */}
      <dialog
        ref={dialogEl}
        aria-modal="true"
        aria-label={local.ariaLabel}
        onCancel={handleCancel}
        onClick={handleBackdropClick}
        class="ksui-modal-dialog"
      >
        <div
          ref={(el) => {
            cardEl = el;
            onCleanup(useFocusTrap(el));
          }}
          tabIndex={-1}
          class={`ksui-modal-card${local.tone === "danger" ? " danger" : ""}${local.padding === "none" ? " ksui-modal-card--flush" : ""}`}
          style={{ "max-width": SIZE_MAX_WIDTH[local.size ?? "lg"] }}
        >
          {/* Value is a closure over dialogEl, not its value at Provider-creation
              time — dialogEl is still undefined here (ref hasn't fired yet), but
              every popover reads this accessor lazily, well after mount. */}
          <ModalLayerProvider value={() => dialogEl ?? null}>
            <ModalContentBoundary
              suspenseFallback={local.suspenseFallback}
              errorFallback={local.errorFallback}
              onClose={local.onClose}
            >
              {local.children}
            </ModalContentBoundary>
          </ModalLayerProvider>
        </div>
      </dialog>
    </Portal>
  );
}

function openModalDialogs(): HTMLDialogElement[] {
  const open = [...document.querySelectorAll<HTMLDialogElement>("dialog[open]")];
  try {
    return open.filter((d) => d.matches(":modal"));
  } catch {
    // Engines without :modal support; treat every open dialog as modal.
    return open;
  }
}

function SheetModal(local: LocalProps, size?: ModalSize): JSX.Element {
  let overlayEl: HTMLDivElement | undefined;
  let cardEl: HTMLDivElement | undefined;
  let previouslyFocused: HTMLElement | null = captureActiveElement();

  lockPullToRefresh();
  onCleanup(unlockPullToRefresh);

  onMount(() => {
    if (cardEl) focusInitialModalTarget(cardEl);
  });

  onCleanup(() => {
    const triggerToRestore = previouslyFocused;
    previouslyFocused = null;
    queueMicrotask(() => restoreFocus(triggerToRestore));
  });

  const handleKey = (e: KeyboardEvent) => {
    if (e.key !== "Escape" || e.defaultPrevented) return;
    if (local.dismissable === false) return;
    // A modal <dialog> stacked above this sheet owns Escape (it gets `cancel`);
    // closing here too would discard the sheet underneath.
    if (openModalDialogs().some((d) => !d.contains(overlayEl ?? null))) return;
    local.onClose();
  };
  if (typeof window !== "undefined") {
    window.addEventListener("keydown", handleKey);
    onCleanup(() => window.removeEventListener("keydown", handleKey));
  }

  const handleBackdropClick = () => {
    if (local.dismissable === false) return;
    local.onClose();
  };

  // No ModalLayerProvider here: a sheet is a plain <div>, never showModal()'d,
  // so it introduces no inertness barrier of its own — children keep whatever
  // ModalLayerContext value is already ambient (an outer DialogModal's
  // dialogEl if nested inside one, otherwise the default null/document.body).
  return (
    <Portal>
      <div ref={overlayEl} class="ksui-modal-sheet-overlay">
        {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */}
        <div class="ksui-modal-sheet-backdrop" onClick={handleBackdropClick} />
        <div
          ref={(el) => {
            cardEl = el;
            onCleanup(useFocusTrap(el));
          }}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-label={local.ariaLabel}
          class={`ksui-modal-sheet-card${local.tone === "danger" ? " danger" : ""}`}
          style={{ "max-width": SIZE_MAX_WIDTH[size ?? "3xl"] }}
        >
          <ModalContentBoundary
            suspenseFallback={local.suspenseFallback}
            errorFallback={local.errorFallback}
            onClose={local.onClose}
          >
            {local.children}
          </ModalContentBoundary>
        </div>
      </div>
    </Portal>
  );
}

export default Modal;
