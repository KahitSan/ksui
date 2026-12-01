import { createEffect, createSignal, onCleanup, type Accessor, type JSX } from "solid-js";
import { usePopoverMount } from "../utils/modal-layer";
import { useTopLayer } from "../utils/top-layer";

export interface PopupLayerOptions {
  open: Accessor<boolean>;
  onOpenChange: (open: boolean) => void;
  getAnchor: () => HTMLElement | undefined;
  getPopup: () => HTMLElement | undefined;
  minWidth?: number;
  maxHeight?: number;
  flipThreshold?: number;
  align?: "start" | "end";
  /** Restore focus to the anchor when closed via Escape. Default true. */
  restoreFocusOnEscape?: boolean;
}

export interface PopupLayerHandle {
  mount: () => Node;
  style: Accessor<JSX.CSSProperties>;
  updatePosition: () => void;
  bindPopup: (el: HTMLElement) => void;
  stateAttr: () => "open" | "closed";
}

/**
 * Shared popup positioning and dismissal primitive for ksui overlays.
 * Uses bottom-anchored upward flipping so short lists stay flush with their
 * trigger, and wires useTopLayer + usePopoverMount for native <dialog> modals.
 */
export function createPopupLayer(options: PopupLayerOptions): PopupLayerHandle {
  const mount = usePopoverMount();
  const [style, setStyle] = createSignal<JSX.CSSProperties>({});

  const updatePosition = () => {
    const anchor = options.getAnchor();
    if (!anchor) return;
    const rect = anchor.getBoundingClientRect();
    const vpHeight = window.innerHeight;
    const vpWidth = window.innerWidth;
    const minWidth = options.minWidth ?? 240;
    const maxHeightCap = options.maxHeight ?? 360;
    const flipThreshold = options.flipThreshold ?? 200;
    const width = Math.max(minWidth, rect.width);
    const spaceBelow = vpHeight - rect.bottom;
    const spaceAbove = rect.top;
    const flipUp = spaceBelow < flipThreshold && spaceAbove > spaceBelow;
    const maxHeight = Math.max(
      160,
      Math.min(maxHeightCap, (flipUp ? spaceAbove : spaceBelow) - 12),
    );
    const rawLeft = options.align === "end" ? rect.right - width : rect.left;
    const left = Math.min(Math.max(8, rawLeft), Math.max(8, vpWidth - width - 8));

    setStyle({
      position: "fixed",
      ...(flipUp
        ? { bottom: `${Math.max(8, vpHeight - rect.top + 4)}px` }
        : { top: `${rect.bottom + 4}px` }),
      left: `${left}px`,
      width: `${width}px`,
      "max-height": `${maxHeight}px`,
    });
  };

  createEffect(() => {
    if (!options.open()) return;
    updatePosition();

    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (options.getAnchor()?.contains(target)) return;
      if (options.getPopup()?.contains(target)) return;
      options.onOpenChange(false);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      options.onOpenChange(false);
      if (options.restoreFocusOnEscape !== false) {
        queueMicrotask(() => options.getAnchor()?.focus());
      }
    };

    const onReflow = () => updatePosition();

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("resize", onReflow);
    window.addEventListener("scroll", onReflow, true);
    onCleanup(() => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("resize", onReflow);
      window.removeEventListener("scroll", onReflow, true);
    });
  });

  const bindPopup = (el: HTMLElement) => {
    onCleanup(useTopLayer(el));
  };

  const stateAttr = (): "open" | "closed" => (options.open() ? "open" : "closed");

  return { mount, style, updatePosition, bindPopup, stateAttr };
}
