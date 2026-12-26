import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { afterEach, describe, expect, it, vi } from "vitest";
import MarkdownNotes from "./MarkdownNotes";
import { configureActiveWorkspace, configurePermissions } from "../../utils/integration";

const answer = (name: string) =>
  new Response(JSON.stringify({ id: 7, name_raw: name, email: null, phone: null }));

async function hover(expected: string) {
  const view = render(() => <MarkdownNotes value="@[Sample](client:7)" />);
  fireEvent.focus(screen.getByTestId("mention-chip"));
  await vi.waitFor(() =>
    expect(screen.getByTestId("mention-hover-card").textContent).toContain(expected)
  );
  view.unmount();
}

describe("MarkdownNotes mention card and workspaces", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("never shows a card cached in another workspace", async () => {
    configurePermissions(() => true);
    let workspace = 1;
    configureActiveWorkspace(() => workspace);
    const fetch = vi.fn(async () => answer(`Client of ${workspace}`));
    vi.stubGlobal("fetch", fetch);
    await hover("Client of 1");
    workspace = 2;
    await hover("Client of 2");
    workspace = 1;
    await hover("Client of 1");
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("keeps no card when the host names no workspace", async () => {
    configurePermissions(() => true);
    configureActiveWorkspace(() => null);
    let calls = 0;
    vi.stubGlobal("fetch", vi.fn(async () => answer(`Answer ${++calls}`)));
    await hover("Answer 1");
    await hover("Answer 2");
  });

  it("drops an answer that arrives after a workspace switch", async () => {
    configurePermissions(() => true);
    let workspace = 3;
    configureActiveWorkspace(() => workspace);
    let reply!: (value: Response) => void;
    vi.stubGlobal("fetch", vi.fn(() => new Promise<Response>((done) => (reply = done))));
    render(() => <MarkdownNotes value="@[Sample](client:7)" />);
    fireEvent.focus(screen.getByTestId("mention-chip"));
    workspace = 4;
    reply(answer("Client of 3"));
    await new Promise((done) => setTimeout(done, 0));
    expect(document.body.textContent).not.toContain("Client of 3");
  });

  it("renders a shimmer skeleton instead of bare Loading text while mention card fetches", async () => {
    configurePermissions(() => true);
    configureActiveWorkspace(() => 99);
    let reply!: (value: Response) => void;
    vi.stubGlobal("fetch", vi.fn(() => new Promise<Response>((done) => (reply = done))));
    render(() => <MarkdownNotes value="@[LoadingSample](client:12)" />);
    fireEvent.focus(screen.getByTestId("mention-chip"));

    const skeleton = await screen.findByTestId("mention-hover-skeleton");
    expect(skeleton.getAttribute("aria-busy")).toBe("true");
    expect(screen.getByTestId("mention-hover-card").textContent).not.toContain("Loading…");

    reply(answer("Loaded Client"));
    await vi.waitFor(() =>
      expect(screen.getByTestId("mention-hover-card").textContent).toContain("Loaded Client"),
    );
    expect(screen.queryByTestId("mention-hover-skeleton")).toBeNull();
  });
});
