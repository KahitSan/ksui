import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { afterEach, describe, expect, it, vi } from "vitest";
import CameraCapture from "./CameraCapture";

const stop = vi.fn();
const stream = { getTracks: () => [{ stop }] } as unknown as MediaStream;
const tick = () => new Promise((done) => setTimeout(done, 0));

function camera(getUserMedia: () => Promise<MediaStream>) {
  vi.stubGlobal("navigator", { mediaDevices: { getUserMedia } });
  HTMLMediaElement.prototype.play = vi.fn(async () => {});
}

describe("CameraCapture", () => {
  afterEach(() => {
    cleanup();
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
