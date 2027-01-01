import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@solidjs/testing-library";
import { DataTable, type DataTableColumn } from "./DataTable";

// DataTable is the most reused widget in every plugin's list view. This suite
// covers the CLIENT-SIDE mode (static data prop) only — server-side mode
// (fetchFn) requires async mocks and is covered by the transactions integration
// test. The dedup rule: a plugin UI test must NOT re-assert "columns render
// headers" or "pagination shows page 2" — those are owned here.

type Row = { id: number; name: string; amount: number };

const COLUMNS: DataTableColumn<Row>[] = [
  { data: "name" },
  { data: "amount", orderable: true },
];

const DATA: Row[] = [
  { id: 1, name: "Alpha", amount: 100 },
  { id: 2, name: "Beta", amount: 200 },
  { id: 3, name: "Gamma", amount: 300 },
];

describe("DataTable (client-side mode)", () => {
  it("renders column headers", () => {
    render(() => <DataTable columns={COLUMNS} data={DATA} />);
    expect(screen.getByText("Name")).toBeTruthy();
    expect(screen.getByText("Amount")).toBeTruthy();
  });

  it("renders all rows", () => {
    render(() => <DataTable columns={COLUMNS} data={DATA} />);
    expect(screen.getByText("Alpha")).toBeTruthy();
    expect(screen.getByText("Beta")).toBeTruthy();
    expect(screen.getByText("Gamma")).toBeTruthy();
  });

  it("shows empty state when data is empty", () => {
    render(() => (
      <DataTable columns={COLUMNS} data={[]} emptyMessage="No records" />
    ));
    expect(screen.getByText("No records")).toBeTruthy();
  });

  it("respects default search input placeholder", () => {
    render(() => (
      <DataTable columns={COLUMNS} data={DATA} searchPlaceholder="Filter..." />
    ));
    expect(screen.getByPlaceholderText("Filter...")).toBeTruthy();
  });

  it("respects pageLength: only that many rows render on page 1 (client-side)", () => {
    render(() => (
      <DataTable columns={COLUMNS} data={DATA} paging={true} pageLength={2} />
    ));
    // page size 2 over 3 rows → page 1 shows the first two, the third is on page 2.
    expect(screen.getByText("Alpha")).toBeTruthy();
    expect(screen.getByText("Beta")).toBeTruthy();
    expect(screen.queryByText("Gamma")).toBeNull();
  });
});

describe("DataTable filtersAlwaysVisible", () => {
  const filters = () => <button type="button">Status: Paid</button>;

  it("collapses filters behind a Filter toggle by default", () => {
    const { container } = render(() => <DataTable columns={COLUMNS} data={DATA} filters={filters()} />);
    expect(screen.getByRole("button", { name: "Filter" })).toBeTruthy();
    expect(container.querySelector(".ksui-datatable-filters-open")).toBeNull();
  });

  it("renders filters once, outside any toggle, when always visible", () => {
    const { container } = render(() => (
      <DataTable columns={COLUMNS} data={DATA} filters={filters()} filtersAlwaysVisible />
    ));
    expect(screen.queryByRole("button", { name: "Filter" })).toBeNull();
    expect(screen.getAllByRole("button", { name: "Status: Paid" })).toHaveLength(1);
    expect(container.querySelector(".ksui-datatable-filters-open")?.textContent).toBe("Status: Paid");
  });
});

describe("DataTable emptyContent", () => {
  it("renders the empty content slot instead of the empty message", async () => {
    render(() => (
      <DataTable
        columns={COLUMNS}
        data={[]}
        emptyMessage="No data yet."
        emptyContent={() => <button type="button">Clear filter</button>}
      />
    ));
    expect(await screen.findByRole("button", { name: "Clear filter" })).toBeTruthy();
    expect(screen.queryByText("No data yet.")).toBeNull();
  });

  it("keeps the empty message when no slot is given", async () => {
    render(() => <DataTable columns={COLUMNS} data={[]} emptyMessage="No data yet." />);
    expect(await screen.findByText("No data yet.")).toBeTruthy();
  });

  it("renders the empty state outside the horizontal scroll container", async () => {
    const { container } = render(() => (
      <DataTable columns={COLUMNS} data={[]} emptyMessage="No data yet." />
    ));
    const emptyEl = (await screen.findByText("No data yet.")).closest(".ksui-datatable-empty");
    expect(emptyEl).toBeTruthy();
    expect(emptyEl?.closest(".ksui-datatable-scroll")).toBeNull();
    expect(container.querySelector(".ksui-datatable")?.contains(emptyEl!)).toBe(true);
  });
});

describe("DataTable mobile FilterDropdown backdrop", () => {
  it("renders a dimmed backdrop, stays open when interacting inside the menu, and closes on backdrop or Escape", async () => {
    const parentClick = vi.fn();
    render(() => (
      <div onClick={parentClick}>
        <DataTable
          columns={COLUMNS}
          data={DATA}
          filters={
            <select aria-label="Staff">
              <option value="">All staff</option>
              <option value="u1">Alex</option>
            </select>
          }
        />
      </div>
    ));

    const toggle = screen.getByRole("button", { name: "Filter" });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByTestId("datatable-filter-backdrop")).toBeNull();

    await fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    const backdrop = screen.getByTestId("datatable-filter-backdrop");
    expect(backdrop).toBeTruthy();

    // Clicking inside the filter menu must not collapse it
    const menuSelect = backdrop.parentElement!.querySelector("select")!;
    await fireEvent.click(menuSelect);
    expect(screen.getByTestId("datatable-filter-backdrop")).toBeTruthy();

    // Clicking the backdrop closes only the menu (not an ancestor click handler)
    parentClick.mockClear();
    await fireEvent.click(backdrop);
    expect(screen.queryByTestId("datatable-filter-backdrop")).toBeNull();
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(parentClick).not.toHaveBeenCalled();

    // Escape closes the menu too
    await fireEvent.click(toggle);
    expect(screen.getByTestId("datatable-filter-backdrop")).toBeTruthy();
    await fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByTestId("datatable-filter-backdrop")).toBeNull();
  });
});

describe("DataTable mobile controls wrapping", () => {
  it("wraps toolbar controls and lets the search input shrink inside narrow viewports", async () => {
    vi.resetModules();
    document.getElementById("ksui-datatable-style")?.remove();
    const { DataTable: FreshDataTable } = await import("./DataTable");
    render(() => <FreshDataTable columns={COLUMNS} data={DATA} />);
    const style = document.getElementById("ksui-datatable-style")?.textContent ?? "";
    expect(style).toMatch(/\.ksui-datatable-controls\{[^}]*flex-wrap:wrap/);
    expect(style).toMatch(/\.ksui-datatable-controls\{[^}]*max-width:100%/);
    expect(style).toMatch(/\.ksui-datatable-controls\{[^}]*min-width:0/);
    expect(style).toMatch(/\.ksui-datatable-search-wrap\{[^}]*flex:1 1 10rem;min-width:0/);
    expect(style).toMatch(/@media \(min-width:640px\)\{\.ksui-datatable-search-wrap\{flex:0 0 auto;\}/);
  });
});

describe("DataTable (server-side race & error resilience)", () => {
  function deferred<T>() {
    let resolve!: (v: T) => void;
    let reject!: (e: unknown) => void;
    const promise = new Promise<T>((res, rej) => {
      resolve = res;
      reject = rej;
    });
    return { promise, resolve, reject };
  }

  it("discards stale out-of-order paginated responses", async () => {
    const page1 = deferred<{ data: Row[]; total: number }>();
    const page2 = deferred<{ data: Row[]; total: number }>();
    const fetchFn = vi.fn((params: { page: number }) =>
      params.page === 1 ? page1.promise : page2.promise,
    );

    render(() => (
      <DataTable
        columns={COLUMNS}
        fetchFn={fetchFn}
        paging={true}
        pageLength={1}
      />
    ));

    // Resolve page 1 first so pagination controls appear, then race page 2 against page 1.
    page1.resolve({ data: [{ id: 1, name: "Initial", amount: 10 }], total: 2 });
    await screen.findByText("Initial");

    const slowPage2 = deferred<{ data: Row[]; total: number }>();
    const fastPage1 = deferred<{ data: Row[]; total: number }>();
    let call = 0;
    fetchFn.mockImplementation(() => (++call === 1 ? slowPage2.promise : fastPage1.promise));

    await fireEvent.click(screen.getByLabelText("Next page"));
    await fireEvent.click(screen.getByLabelText("Previous page"));

    fastPage1.resolve({ data: [{ id: 1, name: "FreshPage1", amount: 11 }], total: 2 });
    await screen.findByText("FreshPage1");

    slowPage2.resolve({ data: [{ id: 2, name: "StalePage2", amount: 22 }], total: 2 });
    await Promise.resolve();
    await Promise.resolve();

    expect(screen.getByText("FreshPage1")).toBeTruthy();
    expect(screen.queryByText("StalePage2")).toBeNull();
  });

  it("preserves loaded rows and shows a non-blocking retry banner on paginated HTTP 500", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    let shouldFail = false;
    const fetchFn = vi.fn(async () => {
      if (shouldFail) throw new Error("HTTP 500: server error");
      return { data: [{ id: 1, name: "LoadedRow", amount: 100 }], total: 2 };
    });

    render(() => (
      <DataTable
        columns={COLUMNS}
        fetchFn={fetchFn}
        paging={true}
        pageLength={1}
      />
    ));

    await screen.findByText("LoadedRow");

    shouldFail = true;
    await fireEvent.click(screen.getByLabelText("Next page"));

    const banner = await screen.findByTestId("datatable-error-banner");
    expect(banner.getAttribute("role")).toBe("alert");
    // Previously loaded row must remain visible.
    expect(screen.getByText("LoadedRow")).toBeTruthy();

    // Retry recovers and clears the banner.
    shouldFail = false;
    await fireEvent.click(screen.getByTestId("datatable-retry-btn"));
    await vi.waitFor(() => {
      expect(screen.queryByTestId("datatable-error-banner")).toBeNull();
    });
    expect(screen.getByText("LoadedRow")).toBeTruthy();
    errSpy.mockRestore();
  });
});
