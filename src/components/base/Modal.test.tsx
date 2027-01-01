import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createResource, createSignal, Show, Suspense } from "solid-js";
import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { checkPattern } from "../../test/check-pattern";
import Modal, { ModalBody, ModalFooter } from "./Modal";
import ModalHeader from "./ModalHeader";
import Tooltip from "./Tooltip";

// Modal is the most critical shared widget — it wraps a native <dialog> with
// focus trap, Escape handling, and backdrop-click dismissal. Every plugin's
// create/edit/void flow opens a Modal, so its behavior is the canonical
// dedup source: a plugin UI test must NOT re-assert that "Escape closes the
// modal" or "clicking the backdrop calls onClose".
//
// Modal has no `open` prop — mount === open, unmount === closed. Wrap in
// `<Show when={...}>` to control visibility (same pattern the plugins use).

describe("Modal", () => {
  it("renders children inside a dialog portaled to document.body", () => {
    const { container } = render(() => (
      <Modal onClose={() => {}}>
        <p>modal content</p>
      </Modal>
    ));
    expect(container.querySelector("dialog")).toBeNull();
    const dialog = document.body.querySelector("dialog");
    expect(dialog).not.toBeNull();
    expect(dialog!.getAttribute("aria-modal")).toBe("true");
    expect(dialog!.textContent).toContain("modal content");
  });

  it("calls onClose when Escape is pressed (dismissable by default)", () => {
    const onClose = vi.fn();
    render(() => (
      <Modal onClose={onClose}>
        <p>content</p>
      </Modal>
    ));
    const dialog = document.body.querySelector("dialog")!;
    dialog.dispatchEvent(new KeyboardEvent("cancel", { bubbles: true }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("does NOT call onClose when dismissable=false", () => {
    const onClose = vi.fn();
    render(() => (
      <Modal onClose={onClose} dismissable={false}>
        <p>content</p>
      </Modal>
    ));
    const dialog = document.body.querySelector("dialog")!;
    dialog.dispatchEvent(new KeyboardEvent("cancel", { bubbles: true }));
    expect(onClose).not.toHaveBeenCalled();
  });

  it("sets the requested size as max-width on the card", () => {
    render(() => (
      <Modal onClose={() => {}} size="sm">
        <p>sized</p>
      </Modal>
    ));
    const card = document.body.querySelector(".ksui-modal-card")!;
    expect(card.getAttribute("style")).toContain("max-width");
  });

  it("applies danger tone class when tone='danger'", () => {
    render(() => (
      <Modal onClose={() => {}} tone="danger">
        <p>danger</p>
      </Modal>
    ));
    const card = document.body.querySelector(".ksui-modal-card")!;
    expect(card.className).toContain("danger");
  });

  describe("sheet variant", () => {
    // jsdom has no showModal()/close(); stand them in so a stacked dialog is open.
    const proto = HTMLDialogElement.prototype;
    const original = { showModal: proto.showModal, close: proto.close };
    beforeEach(() => {
      proto.showModal = function (this: HTMLDialogElement) {
        this.setAttribute("open", "");
      };
      proto.close = function (this: HTMLDialogElement) {
        this.removeAttribute("open");
      };
    });
    afterEach(() => {
      cleanup(); // unmount while the stubs still exist
      proto.showModal = original.showModal;
      proto.close = original.close;
    });

    it("calls onClose on Escape", () => {
      const onClose = vi.fn();
      render(() => (
        <Modal variant="sheet" onClose={onClose}>
          <p>sheet</p>
        </Modal>
      ));
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      expect(onClose).toHaveBeenCalledOnce();
    });

    it("leaves Escape to a dialog opened on top of it", () => {
      const onSheetClose = vi.fn();
      const onDialogClose = vi.fn();
      render(() => (
        <Modal variant="sheet" onClose={onSheetClose}>
          <Modal onClose={onDialogClose}>
            <button type="button">inside</button>
          </Modal>
        </Modal>
      ));
      const dialog = document.body.querySelector("dialog")!;
      expect(dialog.open).toBe(true);

      // A browser delivers Escape as keydown (bubbling to window) and then
      // fires cancel on the topmost modal dialog.
      dialog
        .querySelector("button")!
        .dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      dialog.dispatchEvent(new Event("cancel", { cancelable: true }));

      expect(onSheetClose).not.toHaveBeenCalled();
      expect(onDialogClose).toHaveBeenCalledOnce();
    });

    it("ignores an Escape keydown another handler already consumed", () => {
      const onClose = vi.fn();
      render(() => (
        <Modal variant="sheet" onClose={onClose}>
          <p>sheet</p>
        </Modal>
      ));
      const e = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
      e.preventDefault();
      window.dispatchEvent(e);
      expect(onClose).not.toHaveBeenCalled();
    });
  });

  it("passes checkPattern for a labeled modal dialog", async () => {
    render(() => (
      <Modal onClose={() => {}} ariaLabel="Confirm action">
        <p>modal content</p>
      </Modal>
    ));
    await checkPattern(document.body, "dialog");
  });

  it("renders ModalBody and ModalFooter with shared spacing classes and flush card option", async () => {
    render(() => (
      <Modal onClose={() => {}} ariaLabel="Structured dialog" padding="none">
        <ModalHeader title="Record payments" onClose={() => {}} />
        <ModalBody data-testid="structured-body" class="space-y-4">
          <p>Body content</p>
        </ModalBody>
        <ModalFooter data-testid="structured-footer">
          <button type="button">Cancel</button>
          <button type="button">Save</button>
        </ModalFooter>
      </Modal>
    ));
    const card = document.body.querySelector(".ksui-modal-card")!;
    expect(card.classList.contains("ksui-modal-card--flush")).toBe(true);
    const body = document.body.querySelector("[data-testid='structured-body']")!;
    expect(body.classList.contains("ksui-modal-body")).toBe(true);
    expect(body.classList.contains("space-y-4")).toBe(true);
    const footer = document.body.querySelector("[data-testid='structured-footer']")!;
    expect(footer.tagName).toBe("FOOTER");
    expect(footer.classList.contains("ksui-modal-footer")).toBe(true);
    await checkPattern(document.body, "dialog");
  });

  it("sets explicit theme foreground color on dialog and sheet overlay styles", async () => {
    vi.resetModules();
    const { default: FreshModal } = await import("./Modal");
    render(() => (
      <FreshModal onClose={() => {}} ariaLabel="Themed dialog">
        <p>content</p>
      </FreshModal>
    ));
    const style = document.getElementById("ksui-modal-style");
    expect(style).not.toBeNull();
    const css = style!.textContent ?? "";
    const darkFg = "#" + "ffffff";
    expect(css).toMatch(new RegExp(`\\.ksui-modal-dialog\\{[^}]*color:var\\(--ks-fg,${darkFg}\\)`));
    expect(css).toMatch(new RegExp(`\\.ksui-modal-sheet-overlay\\{[^}]*color:var\\(--ks-fg,${darkFg}\\)`));
  });

  it("isolates suspended child resources in default variant without blanking parent Suspense", async () => {
    let resolveData!: (value: string) => void;
    const AsyncChild = () => {
      const [data] = createResource(
        () => new Promise<string>((resolve) => (resolveData = resolve)),
      );
      return <p data-testid="modal-async-content">{data()}</p>;
    };

    render(() => (
      <Suspense fallback={<div data-testid="parent-blank">parent blank</div>}>
        <div data-testid="parent-shell">parent shell</div>
        <Modal onClose={() => {}} ariaLabel="Async dialog">
          <AsyncChild />
        </Modal>
      </Suspense>
    ));

    expect(screen.getByTestId("parent-shell")).toBeTruthy();
    expect(screen.queryByTestId("parent-blank")).toBeNull();
    const fallback = screen.getByTestId("modal-suspense-fallback");
    expect(fallback.getAttribute("aria-busy")).toBe("true");
    expect(fallback.textContent).not.toContain("Loading");

    resolveData("Loaded inside dialog");
    expect((await screen.findByTestId("modal-async-content")).textContent).toBe(
      "Loaded inside dialog",
    );
    expect(screen.queryByTestId("modal-suspense-fallback")).toBeNull();
    expect(screen.queryByTestId("parent-blank")).toBeNull();
  });

  it("isolates suspended child resources in sheet variant and honors custom suspenseFallback", async () => {
    let resolveData!: (value: string) => void;
    const AsyncChild = () => {
      const [data] = createResource(
        () => new Promise<string>((resolve) => (resolveData = resolve)),
      );
      return <p data-testid="sheet-async-content">{data()}</p>;
    };

    render(() => (
      <Suspense fallback={<div data-testid="parent-blank">parent blank</div>}>
        <div data-testid="parent-shell">parent shell</div>
        <Modal
          variant="sheet"
          onClose={() => {}}
          ariaLabel="Async sheet"
          suspenseFallback={<div data-testid="custom-sheet-skeleton">skeleton</div>}
        >
          <AsyncChild />
        </Modal>
      </Suspense>
    ));

    expect(screen.getByTestId("parent-shell")).toBeTruthy();
    expect(screen.queryByTestId("parent-blank")).toBeNull();
    expect(screen.getByTestId("custom-sheet-skeleton")).toBeTruthy();

    resolveData("Loaded inside sheet");
    expect((await screen.findByTestId("sheet-async-content")).textContent).toBe(
      "Loaded inside sheet",
    );
    expect(screen.queryByTestId("custom-sheet-skeleton")).toBeNull();
    expect(screen.queryByTestId("parent-blank")).toBeNull();
  });

  describe("initial focus and focus restoration", () => {
    const proto = HTMLDialogElement.prototype;
    const original = { showModal: proto.showModal, close: proto.close };
    beforeEach(() => {
      proto.showModal = function (this: HTMLDialogElement) {
        this.setAttribute("open", "");
      };
      proto.close = function (this: HTMLDialogElement) {
        this.removeAttribute("open");
      };
    });
    afterEach(() => {
      cleanup();
      proto.showModal = original.showModal;
      proto.close = original.close;
    });

    it("focuses the dialog container instead of a header info tooltip or close button when there are no inputs", async () => {
      render(() => (
        <Modal onClose={() => {}} ariaLabel="Info dialog">
          <ModalHeader
            title={() => (
              <span class="inline-flex items-center gap-2">
                <span>Details</span>
                <Tooltip content="Helpful note">
                  <button type="button" data-testid="header-info-btn">
                    i
                  </button>
                </Tooltip>
              </span>
            )}
            onClose={() => {}}
          />
          <ModalBody>
            <p>Read-only summary</p>
          </ModalBody>
        </Modal>
      ));

      const card = document.body.querySelector<HTMLElement>(".ksui-modal-card")!;
      expect(card.getAttribute("tabindex")).toBe("-1");
      expect(document.activeElement).toBe(card);
      expect(document.activeElement).not.toBe(screen.getByTestId("header-info-btn"));
      await checkPattern(document.body, "dialog");
    });

    it("focuses the first form input inside ModalBody over header buttons", () => {
      render(() => (
        <Modal onClose={() => {}} ariaLabel="Form dialog">
          <ModalHeader
            title={() => (
              <span class="inline-flex items-center gap-2">
                <span>Create</span>
                <button type="button" data-testid="header-info-btn">
                  i
                </button>
              </span>
            )}
            onClose={() => {}}
          />
          <ModalBody>
            <input data-testid="first-input" type="text" />
          </ModalBody>
        </Modal>
      ));

      expect(document.activeElement).toBe(screen.getByTestId("first-input"));
    });

    it("restores focus to the trigger element on Escape, close X, backdrop click, and Cancel", async () => {
      const modes = ["escape", "close-x", "backdrop", "cancel"] as const;
      for (const mode of modes) {
        const [open, setOpen] = createSignal(false);
        render(() => (
          <>
            <button type="button" data-testid={`trigger-${mode}`} onClick={() => setOpen(true)}>
              Open
            </button>
            <Show when={open()}>
              <Modal onClose={() => setOpen(false)} ariaLabel="Focus test">
                <ModalHeader title="Focus test" onClose={() => setOpen(false)} />
                <ModalBody>
                  <p>Body</p>
                </ModalBody>
                <ModalFooter>
                  <button type="button" data-testid={`cancel-${mode}`} onClick={() => setOpen(false)}>
                    Cancel
                  </button>
                </ModalFooter>
              </Modal>
            </Show>
          </>
        ));

        const trigger = screen.getByTestId(`trigger-${mode}`);
        trigger.focus();
        expect(document.activeElement).toBe(trigger);
        fireEvent.click(trigger);

        const dialog = document.body.querySelector("dialog")!;
        expect(dialog).toBeTruthy();

        if (mode === "escape") {
          dialog.dispatchEvent(new Event("cancel", { cancelable: true }));
        } else if (mode === "close-x") {
          fireEvent.click(screen.getByLabelText("Close"));
        } else if (mode === "backdrop") {
          fireEvent.click(dialog);
        } else {
          fireEvent.click(screen.getByTestId(`cancel-${mode}`));
        }

        await new Promise<void>((resolve) => queueMicrotask(resolve));
        expect(document.activeElement).toBe(trigger);
        cleanup();
      }
    });

    it("restores focus to the nested trigger inside the underlying modal when the top modal closes", async () => {
      const [outerOpen, setOuterOpen] = createSignal(false);
      const [innerOpen, setInnerOpen] = createSignal(false);
      render(() => (
        <>
          <button type="button" data-testid="outer-trigger" onClick={() => setOuterOpen(true)}>
            Outer
          </button>
          <Show when={outerOpen()}>
            <Modal onClose={() => setOuterOpen(false)} ariaLabel="Outer dialog">
              <ModalHeader title="Outer dialog" onClose={() => setOuterOpen(false)} />
              <ModalBody>
                <button type="button" data-testid="inner-trigger" onClick={() => setInnerOpen(true)}>
                  Inner
                </button>
              </ModalBody>
            </Modal>
          </Show>
          <Show when={innerOpen()}>
            <Modal onClose={() => setInnerOpen(false)} ariaLabel="Inner dialog">
              <ModalHeader title="Inner dialog" onClose={() => setInnerOpen(false)} />
              <ModalBody>
                <p>Nested</p>
              </ModalBody>
            </Modal>
          </Show>
        </>
      ));

      const outerTrigger = screen.getByTestId("outer-trigger");
      outerTrigger.focus();
      fireEvent.click(outerTrigger);

      const innerTrigger = screen.getByTestId("inner-trigger");
      innerTrigger.focus();
      fireEvent.click(innerTrigger);

      const dialogs = document.body.querySelectorAll("dialog");
      expect(dialogs.length).toBe(2);
      dialogs[1].dispatchEvent(new Event("cancel", { cancelable: true }));

      await new Promise<void>((resolve) => queueMicrotask(resolve));
      expect(document.activeElement).toBe(innerTrigger);
    });

    it("ignores detached trigger elements gracefully when restoring focus", async () => {
      const [showTrigger, setShowTrigger] = createSignal(true);
      const [open, setOpen] = createSignal(false);
      render(() => (
        <>
          <Show when={showTrigger()}>
            <button type="button" data-testid="ephemeral-trigger" onClick={() => setOpen(true)}>
              Open
            </button>
          </Show>
          <Show when={open()}>
            <Modal onClose={() => setOpen(false)} ariaLabel="Ephemeral">
              <ModalBody>
                <p>Content</p>
              </ModalBody>
            </Modal>
          </Show>
        </>
      ));

      const trigger = screen.getByTestId("ephemeral-trigger");
      trigger.focus();
      fireEvent.click(trigger);
      setShowTrigger(false);
      setOpen(false);
      await new Promise<void>((resolve) => queueMicrotask(resolve));
      expect(document.body.querySelector("dialog")).toBeNull();
    });

    it("isolates throwing children inside DialogModal and SheetModal via local ErrorBoundary", () => {
      const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
      const Boom = () => {
        throw new Error("Modal child failed");
      };

      for (const variant of ["default", "sheet"] as const) {
        render(() => (
          <div>
            <div data-testid={`outer-ok-${variant}`}>Outer alive</div>
            <Modal variant={variant} onClose={() => {}} ariaLabel="Faulty dialog">
              <Boom />
            </Modal>
          </div>
        ));
        expect(screen.getByTestId(`outer-ok-${variant}`)).toBeTruthy();
        const fallback = screen.getByTestId("modal-error-fallback");
        expect(fallback.getAttribute("role")).toBe("alert");
        expect(screen.getByRole("button", { name: "Close" })).toBeTruthy();
        expect(screen.getByRole("button", { name: "Retry" })).toBeTruthy();
        cleanup();
      }
      errSpy.mockRestore();
    });
  });
});
