import { describe, expect, it, vi } from "vitest";
import { createSignal, type JSX } from "solid-js";
import { fireEvent, render, screen } from "@solidjs/testing-library";
import { checkPattern } from "../../../test/check-pattern";
import { ResourcePage } from "./ResourcePage";
import type { ResourceRow, ResourceUiSpec } from "./spec";

const ACTIVE: ResourceRow = { id: 1, name: "Active resource", archived: 1 };
const ARCHIVED: ResourceRow = { id: 2, name: "Archived resource", archived: false };

const SPEC: ResourceUiSpec = {
  basePath: "/api/resources",
  title: "Resources",
  permissions: {
    view: "resources.view",
    create: "resources.create",
    edit: ["resources.edit"],
    delete: "resources.delete",
    restore: "resources.restore",
  },
  softDeleteField: "archived",
  columns: [
    { key: "name", title: "Name", render: { type: "title" } },
  ],
  fields: [
    { key: "name", label: "Name", type: "text", required: true, transform: "trim" },
  ],
  detail: [{ label: "Name", value: { type: "field", key: "name" } }],
  labels: {
    add: "Add resource",
    createTitle: "Create resource",
    createSubmit: "Create",
    editTitle: "Edit resource",
    editSubmit: "Save",
    titleField: "name",
    searchPlaceholder: "Search resources",
    empty: "No resources",
    noResults: "No matching resources",
    createErrorFallback: "Create failed",
    updateErrorFallback: "Update failed",
    networkError: "Network failed",
    archiveTitle: "Archive resource",
    archiveMessage: "Archive this resource?",
    archiveConfirm: "Archive",
  },
  testIdPrefix: "resources",
};

function host(can: (permission: string) => boolean) {
  return {
    PageShell: (props: { title: string; actions?: JSX.Element; children: JSX.Element }) => (
      <section>
        <h1>{props.title}</h1>
        <div>{props.actions}</div>
        {props.children}
      </section>
    ),
    can,
  };
}

function fetchFor(rows: ResourceRow[], detail = rows[0], failure?: { method: string; body: string }) {
  return vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? "GET";
    if (failure && method === failure.method && url.endsWith(failure.body)) {
      return new Response(JSON.stringify({ error: `${method} failed visibly` }), {
        status: 403,
        headers: { "Content-Type": "application/json" },
      });
    }
    if (method === "GET" && url.includes("/api/resources/")) {
      return new Response(JSON.stringify(detail), { status: 200 });
    }
    if (method === "GET") {
      return new Response(JSON.stringify({ data: rows, total: rows.length }), { status: 200 });
    }
    return new Response(JSON.stringify(detail), { status: 200 });
  });
}

async function openDetail(fetchImpl: ReturnType<typeof fetchFor>, rowName: string) {
  await screen.findByText(rowName);
  fireEvent.click(screen.getByText(rowName));
  await screen.findByTestId("resources-detail-modal");
  await vi.waitFor(() => expect(screen.queryByTestId("resources-detail-skeleton")).toBeNull());
  expect(fetchImpl).toHaveBeenCalledWith("/api/resources/1", expect.anything());
}

describe("ResourcePage permission gates and mutation failures", () => {
  it("gates the page on view permission", async () => {
    const fetchImpl = fetchFor([ACTIVE]);
    render(() => <ResourcePage spec={SPEC} host={host(() => false)} fetchImpl={fetchImpl} />);
    expect(screen.queryByText("Resources")).toBeNull();
    await new Promise<void>((resolve) => queueMicrotask(resolve));
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("uses create permission for add action, separately from edit permission", async () => {
    const fetchImpl = fetchFor([ACTIVE]);
    render(() => (
      <ResourcePage
        spec={SPEC}
        host={host((permission) => permission !== "resources.create")}
        fetchImpl={fetchImpl}
      />
    ));
    expect(screen.queryByRole("button", { name: "Add resource" })).toBeNull();
    await openDetail(fetchImpl, ACTIVE.name as string);
    expect(screen.getByLabelText("Edit")).toBeTruthy();
  });

  it("uses edit permission for edit action, separately from create permission", async () => {
    const fetchImpl = fetchFor([ACTIVE]);
    render(() => (
      <ResourcePage
        spec={SPEC}
        host={host((permission) => permission !== "resources.edit")}
        fetchImpl={fetchImpl}
      />
    ));
    expect(screen.getByRole("button", { name: "Add resource" })).toBeTruthy();
    await openDetail(fetchImpl, ACTIVE.name as string);
    expect(screen.queryByRole("button", { name: "Edit" })).toBeNull();
  });

  it("uses restore permission for archived rows", async () => {
    const fetchImpl = fetchFor([ARCHIVED], ARCHIVED);
    render(() => (
      <ResourcePage
        spec={SPEC}
        host={host((permission) => permission !== "resources.restore")}
        fetchImpl={fetchImpl}
      />
    ));
    await screen.findByText(ARCHIVED.name as string);
    fireEvent.click(screen.getByText(ARCHIVED.name as string));
    await screen.findByTestId("resources-detail-modal");
    await vi.waitFor(() => expect(screen.queryByTestId("resources-detail-skeleton")).toBeNull());
    expect(screen.queryByTitle("Restore")).toBeNull();
  });

  it("does not use delete permission for restore affordance", async () => {
    const fetchImpl = fetchFor([ARCHIVED], ARCHIVED);
    render(() => (
      <ResourcePage
        spec={SPEC}
        host={host((permission) => permission !== "resources.delete")}
        fetchImpl={fetchImpl}
      />
    ));
    await screen.findByText(ARCHIVED.name as string);
    fireEvent.click(screen.getByText(ARCHIVED.name as string));
    await screen.findByTestId("resources-detail-modal");
    await vi.waitFor(() => expect(screen.queryByTestId("resources-detail-skeleton")).toBeNull());
    expect(screen.getByTitle("Restore")).toBeTruthy();
  });

  it("shows archive failure in detail modal", async () => {
    const fetchImpl = fetchFor([ACTIVE], ACTIVE, { method: "DELETE", body: "/api/resources/1" });
    render(() => <ResourcePage spec={SPEC} host={host(() => true)} fetchImpl={fetchImpl} />);
    await openDetail(fetchImpl, ACTIVE.name as string);
    fireEvent.click(screen.getByTitle("Archive"));
    const confirmDialog = await screen.findByTestId("confirm-dialog");
    fireEvent.click(confirmDialog.querySelector("button:last-child") as HTMLButtonElement);
    expect(await screen.findByText("DELETE failed visibly")).toBeTruthy();
    expect(screen.getByTestId("resources-detail-modal")).toBeTruthy();
  });

  it("shows restore failure in detail modal", async () => {
    const fetchImpl = fetchFor([ARCHIVED], ARCHIVED, { method: "PATCH", body: "/api/resources/2/restore" });
    render(() => <ResourcePage spec={SPEC} host={host(() => true)} fetchImpl={fetchImpl} />);
    await screen.findByText(ARCHIVED.name as string);
    fireEvent.click(screen.getByText(ARCHIVED.name as string));
    await screen.findByTestId("resources-detail-modal");
    await vi.waitFor(() => expect(screen.queryByTestId("resources-detail-skeleton")).toBeNull());
    fireEvent.click(screen.getByTitle("Restore"));
    expect(await screen.findByText("PATCH failed visibly")).toBeTruthy();
  });
});

describe("ResourcePage list load failures", () => {
  const listFetch = (first: () => Promise<Response>, rows: ResourceRow[] = [ACTIVE]) => {
    let calls = 0;
    return vi.fn(async () => {
      calls += 1;
      if (calls === 1) return first();
      return new Response(JSON.stringify({ data: rows, total: rows.length }), { status: 200 });
    });
  };

  it("shows the not-on-this-device state for an offline miss and reloads when back online", async () => {
    const fetchImpl = listFetch(async () =>
      new Response(
        JSON.stringify({ error: "Not on this device yet. Connect to load it.", code: "offline-miss" }),
        { status: 503, headers: { "Content-Type": "application/json", "X-Ks-Offline": "miss" } },
      ),
    );
    render(() => <ResourcePage spec={SPEC} host={host(() => true)} fetchImpl={fetchImpl} />);
    const state = await screen.findByTestId("resources-list-error");
    expect(state.textContent).toBe("Not on this device yet. Connect to load it.");
    expect(state.getAttribute("data-offline")).toBe("miss");
    expect(screen.queryByText("No resources")).toBeNull();

    window.dispatchEvent(new Event("online"));
    expect(await screen.findByText(ACTIVE.name as string)).toBeTruthy();
    expect(screen.queryByTestId("resources-list-error")).toBeNull();
  });

  it("shows the server error for a 4xx answer instead of crashing", async () => {
    const fetchImpl = listFetch(async () =>
      new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: { "Content-Type": "application/json" },
      }),
    );
    render(() => <ResourcePage spec={SPEC} host={host(() => true)} fetchImpl={fetchImpl} />);
    const state = await screen.findByTestId("resources-list-error");
    expect(state.textContent).toBe("Forbidden");
    expect(state.getAttribute("data-offline")).toBeNull();
  });

  it("shows a fallback for a 5xx answer with no JSON body", async () => {
    const fetchImpl = listFetch(async () => new Response("<html>bad gateway</html>", { status: 502 }));
    render(() => <ResourcePage spec={SPEC} host={host(() => true)} fetchImpl={fetchImpl} />);
    const state = await screen.findByTestId("resources-list-error");
    expect(state.textContent).toBe("Could not load this list. Try again.");
  });

  it("shows the network error label when the request itself fails", async () => {
    const fetchImpl = listFetch(async () => {
      throw new TypeError("Failed to fetch");
    });
    render(() => <ResourcePage spec={SPEC} host={host(() => true)} fetchImpl={fetchImpl} />);
    const state = await screen.findByTestId("resources-list-error");
    expect(state.textContent).toBe("Network failed");
  });
});

describe("ResourcePage rows saved on the device", () => {
  it("lists a new record that waits as a row, and marks a waiting edit on its row", async () => {
    const listeners: Array<() => void> = [];
    (window as unknown as { __ksOffline: unknown }).__ksOffline = {
      changes: async () => [
        { id: "q1", action: "create", status: "pending", kind: "create", label: "Waiting resource" },
        { id: "q2", action: "edit", status: "conflict", kind: "edit", ref: "1" },
      ],
      on: (cb: () => void) => {
        listeners.push(cb);
        return () => undefined;
      },
    };
    try {
      render(() => (
        <ResourcePage
          spec={SPEC}
          host={host(() => true)}
          fetchImpl={fetchFor([ACTIVE])}
          offlinePlugin="resources"
        />
      ));
      expect(await screen.findByText("Waiting resource")).toBeTruthy();
      const icons = await screen.findAllByTestId("sync-status-icon");
      expect(icons.map((i) => i.getAttribute("data-state")).sort()).toEqual([
        "needs-you",
        "waiting",
      ]);
      expect(screen.queryByTestId("offline-pending")).toBeNull();
    } finally {
      delete (window as unknown as { __ksOffline?: unknown }).__ksOffline;
    }
  });
});

describe("ResourcePage waiting rows show what the person entered", () => {
  const WIDE: ResourceUiSpec = {
    ...SPEC,
    columns: [
      { key: "name", title: "Name", render: { type: "title" } },
      { key: "city", title: "City", render: { type: "text" } },
      { key: "code", title: "Code", render: { type: "text" } },
    ],
  };
  it("fills a new row from its values, shows TBA for server-only columns, and shows the new values of an edit", async () => {
    (window as unknown as { __ksOffline: unknown }).__ksOffline = {
      changes: async () => [
        { id: "q1", action: "create", status: "pending", kind: "create", label: "x", row: { name: "Rent", city: "Naga" } },
        { id: "q2", action: "edit", status: "pending", kind: "edit", ref: "1", row: { city: "Legazpi" } },
      ],
      on: () => () => undefined,
    };
    try {
      render(() => (
        <ResourcePage
          spec={WIDE}
          host={host(() => true)}
          fetchImpl={fetchFor([{ ...ACTIVE, city: "Iriga", code: "R-1" }])}
          offlinePlugin="resources"
          offlineTba={["code"]}
        />
      ));
      expect(await screen.findByText("Rent")).toBeTruthy();
      expect(screen.getByText("Naga")).toBeTruthy();
      expect(screen.getByText("TBA")).toBeTruthy();
      expect(await screen.findByText("Legazpi")).toBeTruthy();
      expect(screen.queryByText("Iriga")).toBeNull();
    } finally {
      delete (window as unknown as { __ksOffline?: unknown }).__ksOffline;
    }
  });
});

describe("ResourcePage status pill visibility", () => {
  const WITH_STATUS: ResourceUiSpec = {
    ...SPEC,
    columns: [
      { key: "name", title: "Name", render: { type: "title" } },
      {
        key: "archived",
        title: "Status",
        render: {
          type: "status",
          active: { label: "Active", tone: "success" },
          inactive: { label: "Archived", tone: "neutral" },
        },
      },
    ],
    filters: [
      {
        type: "segmented",
        param: "status",
        options: ["active", "archived", "all"],
        default: "active",
        testIdPrefix: "res-status",
      },
    ],
  };

  it("renders status cells with uniform default StatusPill weight across active and archived rows", async () => {
    const fetchImpl = fetchFor([ACTIVE, ARCHIVED]);
    render(() => (
      <ResourcePage
        spec={WITH_STATUS}
        host={host(() => true)}
        fetchImpl={fetchImpl}
      />
    ));
    expect(await screen.findByText("Active resource")).toBeTruthy();
    const activePill = screen.getByText("Active", { selector: "span" });
    const archivedPill = screen.getByText("Archived", { selector: "span" });
    expect(activePill.className).toContain("--ks-success-bg");
    expect(activePill.className).not.toContain("/20");
    expect(archivedPill.className).toContain("--ks-surface-raised");
  });
});

describe("ResourcePage non-blocking openDetail and reactive spec", () => {
  it("opens the detail modal synchronously with a shimmer skeleton before GET /:id resolves", async () => {
    let resolveDetail!: (res: Response) => void;
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/api/resources/1")) {
        return new Promise<Response>((resolve) => {
          resolveDetail = resolve;
        });
      }
      return new Response(JSON.stringify({ data: [ACTIVE], total: 1 }), { status: 200 });
    });

    render(() => <ResourcePage spec={SPEC} host={host(() => true)} fetchImpl={fetchImpl} />);
    await screen.findByText(ACTIVE.name as string);

    fireEvent.click(screen.getByText(ACTIVE.name as string));
    expect(screen.getByTestId("resources-detail-modal")).toBeTruthy();
    expect(screen.getByTestId("resources-detail-skeleton")).toBeTruthy();

    resolveDetail(new Response(JSON.stringify(ACTIVE), { status: 200 }));
    await vi.waitFor(() => expect(screen.queryByTestId("resources-detail-skeleton")).toBeNull());
    expect(screen.getByTestId("resources-detail-modal").textContent).toContain("Active resource");
  });

  it("discards stale detail responses when closed early or switched to another row", async () => {
    const resolvers = new Map<string, (res: Response) => void>();
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/api/resources/1") || url.includes("/api/resources/2")) {
        return new Promise<Response>((resolve) => {
          resolvers.set(url, resolve);
        });
      }
      return new Response(JSON.stringify({ data: [ACTIVE, ARCHIVED], total: 2 }), { status: 200 });
    });

    render(() => <ResourcePage spec={SPEC} host={host(() => true)} fetchImpl={fetchImpl} />);
    await screen.findByText(ACTIVE.name as string);

    fireEvent.click(screen.getByText(ACTIVE.name as string));
    expect(screen.getByTestId("resources-detail-modal")).toBeTruthy();

    // Close early before row 1 resolves.
    fireEvent.click(screen.getByLabelText("Close"));
    expect(screen.queryByTestId("resources-detail-modal")).toBeNull();
    resolvers.get("/api/resources/1")!(new Response(JSON.stringify(ACTIVE), { status: 200 }));
    await new Promise<void>((r) => setTimeout(r, 0));
    expect(screen.queryByTestId("resources-detail-modal")).toBeNull();

    // Reopen row 1, then immediately switch to row 2 before either resolves.
    fireEvent.click(screen.getByText(ACTIVE.name as string));
    const dialog = screen.getByTestId("resources-detail-modal");
    expect(dialog).toBeTruthy();
    const staleResolver = resolvers.get("/api/resources/1")!;

    fireEvent.click(screen.getByLabelText("Close"));
    fireEvent.click(screen.getByText(ARCHIVED.name as string));
    resolvers.get("/api/resources/2")!(new Response(JSON.stringify(ARCHIVED), { status: 200 }));
    await vi.waitFor(() =>
      expect(screen.getByTestId("resources-detail-modal").textContent).toContain("Archived resource"),
    );

    staleResolver(new Response(JSON.stringify(ACTIVE), { status: 200 }));
    await new Promise<void>((r) => setTimeout(r, 0));
    expect(screen.getByTestId("resources-detail-modal").textContent).toContain("Archived resource");
  });

  it("shows a danger Alert with Retry when GET /:id fails", async () => {
    let attempts = 0;
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/api/resources/1")) {
        attempts += 1;
        if (attempts === 1) {
          return new Response(JSON.stringify({ error: "Server exploded" }), {
            status: 500,
            headers: { "Content-Type": "application/json" },
          });
        }
        return new Response(JSON.stringify(ACTIVE), { status: 200 });
      }
      return new Response(JSON.stringify({ data: [ACTIVE], total: 1 }), { status: 200 });
    });

    render(() => <ResourcePage spec={SPEC} host={host(() => true)} fetchImpl={fetchImpl} />);
    await screen.findByText(ACTIVE.name as string);

    fireEvent.click(screen.getByText(ACTIVE.name as string));
    const alert = await screen.findByTestId("resources-detail-error");
    expect(alert.getAttribute("role")).toBe("alert");
    expect(alert.textContent).toContain("Server exploded");

    fireEvent.click(screen.getByText("Retry"));
    await vi.waitFor(() => {
      expect(screen.queryByTestId("resources-detail-error")).toBeNull();
      expect(screen.queryByTestId("resources-detail-skeleton")).toBeNull();
      expect(screen.getByTestId("resources-detail-modal").textContent).toContain("Active resource");
    });
    expect(attempts).toBe(2);
  });

  it("updates filter options and pageLength reactively without remounting the table", async () => {
    const [pageLength, setPageLength] = createSignal(10);
    const [tagOptions, setTagOptions] = createSignal([{ value: "", label: "All tags" }]);
    const fetchImpl = vi.fn(async (_input: RequestInfo | URL) =>
      new Response(JSON.stringify({ data: [ACTIVE], total: 1 }), { status: 200 }),
    );

    render(() => (
      <ResourcePage
        spec={{
          ...SPEC,
          pageLength: pageLength(),
          filters: [
            {
              type: "select",
              param: "tag",
              default: "",
              options: tagOptions(),
            },
          ],
        }}
        host={host(() => true)}
        fetchImpl={fetchImpl}
      />
    ));

    await screen.findByText(ACTIVE.name as string);
    const tableBefore = document.querySelector(".ksui-datatable");
    expect(screen.queryByRole("option", { name: "VIP" })).toBeNull();

    setTagOptions([
      { value: "", label: "All tags" },
      { value: "vip", label: "VIP" },
    ]);
    setPageLength(25);

    expect(await screen.findByRole("option", { name: "VIP" })).toBeTruthy();
    expect(document.querySelector(".ksui-datatable")).toBe(tableBefore);
    await vi.waitFor(() =>
      expect(
        fetchImpl.mock.calls.some((args) => String(args[0]).includes("limit=25")),
      ).toBe(true),
    );
  });
});

describe("ResourcePage canonical modal anatomy", () => {
  const MULTI_SPEC: ResourceUiSpec = {
    ...SPEC,
    fields: [
      { key: "name", label: "Name", type: "text", required: true, transform: "trim" },
      { key: "email", label: "Email", type: "text", transform: "trimOrNull" },
      { key: "phone", label: "Phone", type: "text", transform: "trimOrNull" },
      { key: "notes", label: "Notes", type: "textarea", transform: "trimOrNull" },
    ],
    detail: [
      { label: "Name", value: { type: "field", key: "name" } },
      { label: "Email", value: { type: "field", key: "email" } },
      { label: "Phone", value: { type: "field", key: "phone" } },
      { label: "Notes", value: { type: "field", key: "notes" } },
      { label: "Status", value: { type: "status", key: "archived", active: "Active", inactive: "Archived" } },
    ],
  };
  const RICH_ROW: ResourceRow = {
    id: 1,
    name: "Acme Supplies",
    email: "hello@acme.example",
    phone: "555-0100",
    notes: "Primary regional vendor for office equipment and supplies.",
    archived: 1,
  };

  it("renders Create modal with ModalHeader, scrollable ModalBody 2-col grid, and sticky ModalFooter", async () => {
    const fetchImpl = fetchFor([RICH_ROW], RICH_ROW);
    render(() => <ResourcePage spec={MULTI_SPEC} host={host(() => true)} fetchImpl={fetchImpl} />);
    fireEvent.click(screen.getByTestId("resources-add-btn"));

    const modal = await screen.findByTestId("resources-create-modal");
    const card = modal.closest(".ksui-modal-card") as HTMLElement;
    expect(card.getAttribute("style")).toContain("42rem");
    expect(modal.querySelector(".ksui-modal-header")).not.toBeNull();
    expect(modal.querySelector(".ksui-modal-body")).not.toBeNull();
    const footer = modal.querySelector(".ksui-modal-footer")!;
    expect(footer.textContent).toContain("Cancel");
    expect(footer.textContent).toContain("Create");
    expect(modal.querySelector("form .grid")?.className).toContain("sm:grid-cols-2");
    await checkPattern(document.body, "dialog");
  });

  it("renders Detail modal with 2xl entity layout, clean header, and footer action placement", async () => {
    const fetchImpl = fetchFor([RICH_ROW], RICH_ROW);
    render(() => <ResourcePage spec={MULTI_SPEC} host={host(() => true)} fetchImpl={fetchImpl} />);
    await openDetail(fetchImpl, "Acme Supplies");

    const modal = screen.getByTestId("resources-detail-modal");
    const card = modal.closest(".ksui-modal-card") as HTMLElement;
    expect(card.getAttribute("style")).toContain("42rem");

    const header = modal.querySelector(".ksui-modal-header")!;
    expect(header.querySelector("button[aria-label='Edit']")).toBeNull();
    expect(header.querySelector("button[aria-label='Archive']")).toBeNull();
    expect(header.querySelector("button[aria-label='Close']")).not.toBeNull();

    const detail = screen.getByTestId("resource-entity-detail");
    expect(detail.querySelector("dl")?.className).toContain("sm:grid-cols-2");

    const footer = modal.querySelector(".ksui-modal-footer")!;
    expect(footer.querySelector("button[aria-label='Archive']")).not.toBeNull();
    expect(footer.textContent).toContain("Close");
    expect(footer.querySelector("button[aria-label='Edit']")).not.toBeNull();
    await checkPattern(document.body, "dialog");
  });

  it("aborts and discards slow openDetail response for Record A when Record B opens afterward", async () => {
    const rowA = { id: 1, name: "Alpha Record", code: "A", status: "active" };
    const rowB = { id: 2, name: "Beta Record", code: "B", status: "active" };
    let resolveA!: (r: Response) => void;
    let resolveB!: (r: Response) => void;
    let signalA: AbortSignal | undefined;

    const fetchImpl = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith("/1")) {
        signalA = init?.signal ?? undefined;
        return new Promise<Response>((res) => {
          resolveA = res;
        });
      }
      if (url.endsWith("/2")) {
        return new Promise<Response>((res) => {
          resolveB = res;
        });
      }
      return Promise.resolve(
        new Response(JSON.stringify({ data: [rowA, rowB], total: 2 }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );
    }) as unknown as typeof fetch;

    render(() => <ResourcePage spec={SPEC} host={host(() => true)} fetchImpl={fetchImpl} />);
    await screen.findByText("Alpha Record");

    await fireEvent.click(screen.getByText("Alpha Record"));
    await fireEvent.click(screen.getByLabelText("Close"));
    await fireEvent.click(screen.getByText("Beta Record"));

    expect(signalA?.aborted).toBe(true);

    resolveB(
      new Response(JSON.stringify(rowB), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    await vi.waitFor(() => {
      expect(screen.getByTestId("resources-detail-modal").textContent).toContain("Beta Record");
    });

    resolveA(
      new Response(JSON.stringify(rowA), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    await Promise.resolve();
    await Promise.resolve();

    expect(screen.getByTestId("resources-detail-modal").textContent).toContain("Beta Record");
    expect(screen.getByTestId("resources-detail-modal").textContent).not.toContain("Alpha Record");
  });
});
