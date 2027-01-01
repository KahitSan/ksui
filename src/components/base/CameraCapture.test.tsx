import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CameraCapture from "./CameraCapture";
import { checkPattern } from "../../test/check-pattern";

const stop = vi.fn();
const stream = { getTracks: () => [{ stop }] } as unknown as MediaStream;
const tick = () => new Promise((done) => setTimeout(done, 0));

function camera(getUserMedia: () => Promise<MediaStream>) {
  vi.stubGlobal("navigator", { mediaDevices: { getUserMedia } });
  HTMLMediaElement.prototype.play = vi.fn(async () => {});
}

describe("CameraCapture", () => {
  beforeEach(() => {
    // jsdom lacks HTMLDialogElement.showModal/close, so mirror the open attribute.
    if (!HTMLDialogElement.prototype.showModal) {
      HTMLDialogElement.prototype.showModal = function showModal() {
        this.setAttribute("open", "");
      };
    }
    if (!HTMLDialogElement.prototype.close) {
      HTMLDialogElement.prototype.close = function close() {
        this.removeAttribute("open");
      };
    }
  });

  afterEach(() => {
    cleanup();
    // A camera that left waits for a key release; the next test must not inherit it.
    fireEvent.keyUp(window, { key: "Enter" });
    stop.mockClear();
    vi.unstubAllGlobals();
  });

  it("is a named dialog that takes the focus", async () => {
    camera(async () => stream);
    render(() => <CameraCapture onCapture={() => {}} onClose={() => {}} />);
    await tick();
    expect(screen.getByRole("dialog", { name: "Camera" })).toBeTruthy();
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Close camera" })
    );
  });

  it("follows the dialog pattern", async () => {
    camera(async () => stream);
    render(() => <CameraCapture onCapture={() => {}} onClose={() => {}} />);
    await tick();
    await checkPattern(screen.getByRole("dialog"), "dialog");
  });

  it("ignores a held Enter, and keeps a first press", async () => {
    camera(async () => stream);
    const outer = vi.fn();
    window.addEventListener("keydown", outer);
    render(() => <CameraCapture onCapture={() => {}} onClose={() => {}} />);
    await tick();
    // A prevented keydown never becomes the button's click.
    const held = fireEvent.keyDown(document.activeElement!, { key: "Enter", repeat: true });
    expect(held).toBe(false);
    expect(outer).not.toHaveBeenCalled();
    expect(fireEvent.keyDown(document.activeElement!, { key: "Enter" })).toBe(true);
    expect(outer).toHaveBeenCalledOnce();
    window.removeEventListener("keydown", outer);
  });

  it("closes on Escape without passing the key on", async () => {
    camera(async () => stream);
    const onClose = vi.fn();
    const outer = vi.fn();
    render(() => (
      <div on:keydown={outer}>
        <CameraCapture onCapture={() => {}} onClose={onClose} />
      </div>
    ));
    await tick();
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(onClose).toHaveBeenCalledOnce();
    expect(outer).not.toHaveBeenCalled();
  });

  it("gives the focus back and ignores a key still held after it left", async () => {
    camera(async () => stream);
    const opener = document.body.appendChild(document.createElement("button"));
    opener.focus();
    const outer = vi.fn();
    const view = render(() => <CameraCapture onCapture={() => {}} onClose={() => {}} />);
    await tick();
    view.unmount();
    await tick();
    expect(document.activeElement).toBe(opener);
    opener.addEventListener("keydown", outer);
    for (const key of ["Escape", "Enter"])
      expect(fireEvent.keyDown(opener, { key, repeat: true })).toBe(false);
    expect(outer).not.toHaveBeenCalled();
    fireEvent.keyUp(opener, { key: "Enter" });
    expect(fireEvent.keyDown(opener, { key: "Enter", repeat: true })).toBe(true);
    opener.remove();
  });

  it("keeps the focus and the preview through a photo and a retake", async () => {
    camera(async () => stream);
    HTMLCanvasElement.prototype.getContext = vi.fn(() => ({ drawImage: () => {} })) as never;
    HTMLCanvasElement.prototype.toDataURL = vi.fn(() => "data:image/jpeg;base64,");
    const onClose = vi.fn();
    render(() => <CameraCapture onCapture={() => {}} onClose={onClose} />);
    await tick();
    fireEvent.click(screen.getByRole("button", { name: "Take photo" }));
    await tick();
    expect(document.activeElement?.textContent).toContain("Use Photo");
    fireEvent.click(screen.getByRole("button", { name: "Retake" }));
    await tick();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Take photo" }));
    expect(document.querySelector("video")!.srcObject).toBe(stream);
    (document.activeElement as HTMLElement).blur();
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("stops a camera that answers after the window left", async () => {
    let answer!: (value: MediaStream) => void;
    camera(() => new Promise((done) => (answer = done)));
    const view = render(() => (
      <CameraCapture onCapture={() => {}} onClose={() => {}} />
    ));
    view.unmount();
    answer(stream);
    await tick();
    expect(stop).toHaveBeenCalledOnce();
  });

  it("never submits a form that holds it", async () => {
    camera(async () => stream);
    const view = render(() => (
      <CameraCapture onCapture={() => {}} onClose={() => {}} />
    ));
    await tick();
    const buttons = [...view.container.querySelectorAll("button")];
    expect(buttons.every((button) => button.type === "button")).toBe(true);
  });
});
