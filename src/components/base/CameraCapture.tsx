// Vendored into plugin remotes.
// getUserMedia camera capture modal. Button is ksui's own base primitive.

import { createSignal, onCleanup, onMount, Show, untrack } from "solid-js";
import Button from "./Button";
import Camera from "../../icons/camera";
import X from "../../icons/x";
import { useFocusTrap } from "../../utils/dom";

interface Props {
  onCapture: (file: File) => void;
  onClose: () => void;
}

/** A key still held when the camera leaves must not act on the window behind it. */
function swallowHeldKey() {
  const onDown = (event: KeyboardEvent) => {
    if (!event.repeat) return done();
    if (event.key !== "Escape" && event.key !== "Enter") return;
    event.preventDefault();
    event.stopPropagation();
  };
  const done = () => {
    window.removeEventListener("keydown", onDown, true);
    window.removeEventListener("keyup", done, true);
    window.removeEventListener("blur", done);
  };
  window.addEventListener("keydown", onDown, true);
  window.addEventListener("keyup", done, true);
  window.addEventListener("blur", done);
}

export default function CameraCapture(props: Props) {
  let videoRef: HTMLVideoElement | undefined;
  let canvasRef: HTMLCanvasElement | undefined;
  const [stream, setStream] = createSignal<MediaStream | null>(null);
  const [error, setError] = createSignal("");
  const [captured, setCaptured] = createSignal<string | null>(null);
  let closeRef: HTMLButtonElement | undefined;
  let dialogRef: HTMLDivElement | undefined;
  let actionsRef: HTMLDivElement | undefined;
  let untrap: (() => void) | undefined;
  let left = false;
  const opener = document.activeElement as HTMLElement | null;

  /** Escape closes the camera only, not the window behind it. */
  function onKeyDown(event: KeyboardEvent) {
    const held = event.key === "Enter" && event.repeat;
    if (event.key !== "Escape" && !held) return;
    event.preventDefault();
    event.stopPropagation();
    // The focus moves to the next step's button, which a held Enter would press unseen.
    if (!held) props.onClose();
  }
  // On the document: a press on the backdrop leaves the focus outside the dialog.
  document.addEventListener("keydown", onKeyDown, true);

  function showStream(video: HTMLVideoElement, s: MediaStream) {
    video.srcObject = s;
    void video.play()?.catch(() => {});
  }

  /** Retake builds a new video element, which needs the running stream again. */
  function holdVideo(video: HTMLVideoElement) {
    videoRef = video;
    const s = untrack(stream);
    if (s) showStream(video, s);
  }

  /** The pressed button leaves with its step, so the next step's last button takes the focus. */
  function focusNext() {
    queueMicrotask(() => {
      const buttons = actionsRef?.querySelectorAll("button");
      buttons?.[buttons.length - 1]?.focus();
    });
  }

  onMount(async () => {
    untrap = useFocusTrap(dialogRef);
    closeRef?.focus();
    stream()
      ?.getTracks()
      .forEach((t) => t.stop());
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "environment",
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      });
      // The permission question can outlast the window; the camera must not stay on.
      if (left) return s.getTracks().forEach((t) => t.stop());
      setStream(s);
      if (videoRef) showStream(videoRef, s);
    } catch {
      setError(
        "Could not access camera. Check permissions or try the Browse button instead."
      );
    }
  });

  onCleanup(() => {
    left = true;
    document.removeEventListener("keydown", onKeyDown, true);
    swallowHeldKey();
    untrap?.();
    stream()
      ?.getTracks()
      .forEach((t) => t.stop());
    queueMicrotask(() => {
      if (opener?.isConnected && document.activeElement === document.body)
        opener.focus();
    });
  });

  function takePhoto() {
    if (!videoRef || !canvasRef) return;
    canvasRef.width = videoRef.videoWidth;
    canvasRef.height = videoRef.videoHeight;
    const ctx = canvasRef.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(videoRef, 0, 0);
    setCaptured(canvasRef.toDataURL("image/jpeg", 0.9));
    focusNext();
  }

  function confirmCapture() {
    if (!canvasRef) return;
    const onCapture = props.onCapture;
    canvasRef.toBlob(
      (blob) => {
        if (blob) {
          const file = new File([blob], `capture-${Date.now()}.jpg`, {
            type: "image/jpeg",
          });
          onCapture(file);
        }
      },
      "image/jpeg",
      0.9
    );
  }

  function retake() {
    setCaptured(null);
    focusNext();
  }

  return (
    <div
      ref={dialogRef}
      data-testid="camera-capture-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Camera"
      class="fixed inset-0 z-[60] flex items-center justify-center bg-[var(--ks-overlay,rgba(0,0,0,0.7))] backdrop-blur-sm p-4"
    >
      <div class="bg-[var(--ks-overlay-surface,#18181b)] rounded-xl border border-[var(--ks-border-strong,#3f3f46)] overflow-hidden max-w-lg w-full shadow-2xl">
        <div class="flex items-center justify-between p-3 border-b border-[var(--ks-border,rgba(39,39,42,0.5))]">
          <span
            class="text-sm text-[var(--ks-fg,#ffffff)] font-medium flex items-center gap-2"
            data-testid="camera-capture-title"
          >
            <Camera size={16} /> Camera
          </span>
          <button
            ref={closeRef}
            type="button"
            onClick={() => props.onClose()}
            class="text-[var(--ks-fg-subtle,#71717a)] hover:text-[var(--ks-fg-muted,#a1a1aa)] cursor-pointer"
            aria-label="Close camera"
          >
            <X size={18} />
          </button>
        </div>

        <Show when={error()}>
          <div class="p-6 text-center">
            <p class="text-sm text-[var(--ks-danger-fg,#f87171)] mb-3">
              {error()}
            </p>
            <Button
              type="button"
              intent="secondary"
              variant="ghost"
              onClick={() => props.onClose()}
            >
              Close
            </Button>
          </div>
        </Show>

        <Show when={!error()}>
          <div class="relative bg-[var(--ks-surface,#0f0f0f)] aspect-video">
            <Show when={!captured()}>
              <video
                ref={holdVideo}
                autoplay
                playsinline
                muted
                class="w-full h-full object-cover"
              />
            </Show>
            <Show when={captured()}>
              <img
                src={captured()!}
                alt="Captured"
                class="w-full h-full object-cover"
              />
            </Show>
            <canvas ref={canvasRef} class="hidden" />
          </div>

          <div ref={actionsRef} class="flex items-center justify-center gap-3 p-3">
            <Show
              when={!captured()}
              fallback={
                <>
                  <Button
                    type="button"
                    intent="secondary"
                    variant="ghost"
                    onClick={retake}
                  >
                    Retake
                  </Button>
                  <Button
                    type="button"
                    intent="primary"
                    variant="clip1"
                    onClick={confirmCapture}
                  >
                    Use Photo
                  </Button>
                </>
              }
            >
              <button
                type="button"
                onClick={takePhoto}
                class="w-14 h-14 rounded-full border-4 border-[var(--ks-border-strong,#3f3f46)] bg-[var(--ks-fg,#ffffff)] hover:bg-[var(--ks-fg,#ffffff)] active:scale-95 transition-all cursor-pointer"
                title="Take photo"
                aria-label="Take photo"
              />
            </Show>
          </div>
        </Show>
      </div>
    </div>
  );
}
