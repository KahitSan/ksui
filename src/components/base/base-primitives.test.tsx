import { render, fireEvent, screen } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { describe, expect, it, vi } from "vitest";
import Calendar from "../../icons/calendar";
import CheckBold from "../../icons/check-bold";
import Clock from "../../icons/clock";
import { checkPattern } from "../../test/check-pattern";
import { syncRowClass } from "../../utils/sync-row";
import ConfirmModal from "../composite/ConfirmModal";
import CircularCheckbox from "./CircularCheckbox";
import DataTable, { type DataTableColumn } from "./DataTable";
import EmptyState from "./EmptyState";
import IconStepper from "./IconStepper";
import ScrollableTabs from "./ScrollableTabs";
import { FilterSelect, Select } from "./Select";

type Row = { id: number; name: string; amount: number };

const COLUMNS: DataTableColumn<Row>[] = [
  { data: "name", title: "Name" },
  { data: "amount", title: "Amount", orderable: true },
];

const ROWS: Row[] = Array.from({ length: 15 }, (_, i) => ({
  id: i + 1,
  name: `Item ${i + 1}`,
  amount: (i + 1) * 100,
}));

describe("CircularCheckbox", () => {
  it("supports unchecked, checked, and indeterminate states with keyboard toggle", () => {
    const [checked, setChecked] = createSignal<boolean | "indeterminate">("indeterminate");
    render(() => (
      <CircularCheckbox
        checked={checked()}
        ariaLabel="Select all rows"
        onChange={(next) => setChecked(next)}
      />
    ));

    const el = screen.getByRole("checkbox", { name: "Select all rows" });
    expect(el.getAttribute("aria-checked")).toBe("mixed");

    fireEvent.keyDown(el, { key: " " });
    expect(el.getAttribute("aria-checked")).toBe("true");

    fireEvent.keyDown(el, { key: "Enter" });
    expect(el.getAttribute("aria-checked")).toBe("false");

    fireEvent.click(el);
    expect(el.getAttribute("aria-checked")).toBe("true");
  });

  it("ignores clicks when disabled", () => {
    const onChange = vi.fn();
    render(() => (
      <CircularCheckbox checked={false} disabled ariaLabel="Locked" onChange={onChange} />
    ));
    const el = screen.getByRole("checkbox", { name: "Locked" });
    fireEvent.click(el);
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe("EmptyState", () => {
  it("renders default SVG art, headline, description, and action", () => {
    const onAction = vi.fn();
    render(() => (
      <EmptyState
        title="No records yet"
        description="Add a record to get started."
        action={() => (
          <button type="button" onClick={onAction}>
            Add record
          </button>
        )}
      />
    ));

    expect(screen.getByTestId("empty-state-default-art")).toBeTruthy();
    expect(screen.getByText("No records yet")).toBeTruthy();
    expect(screen.getByText("Add a record to get started.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Add record" }));
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it("renders custom illustration and media vignette slots", () => {
    render(() => (
      <EmptyState
        title="Preview mode"
        media={() => <div data-testid="demo-media">Video</div>}
      />
    ));
    expect(screen.getByTestId("demo-media")).toBeTruthy();
    expect(screen.queryByTestId("empty-state-default-art")).toBeNull();
  });
});

describe("Select & FilterSelect", () => {
  const OPTIONS = [
    { value: "alpha", label: "Alpha" },
    { value: "beta", label: "Beta", description: "Second option" },
    { value: "gamma", label: "Gamma" },
  ];

  it("passes checkPattern('combobox') and updates value via click", async () => {
    const [val, setVal] = createSignal("alpha");
    const { container } = render(() => (
      <Select
        value={val()}
        options={OPTIONS}
        ariaLabel="Choose item"
        onChange={setVal}
        testId="sel-basic"
      />
    ));

    const trigger = screen.getByTestId("sel-basic");
    await checkPattern(container, "combobox", { skipKeyboard: true });
    fireEvent.click(trigger);

    const opt = screen.getByRole("option", { name: /Beta/i });
    fireEvent.click(opt);
    expect(val()).toBe("beta");
  });

  it("supports searchable FilterSelect with clear button, backdrop dim, and keyboard nav", async () => {
    const [val, setVal] = createSignal("alpha");
    render(() => (
      <FilterSelect
        value={val()}
        options={OPTIONS}
        ariaLabel="Status filter"
        dimBackdrop
        onChange={setVal}
        testId="sel-filter"
      />
    ));

    const trigger = screen.getByTestId("sel-filter");
    fireEvent.click(trigger);
    expect(screen.getByTestId("sel-filter-backdrop")).toBeTruthy();

    const input = screen.getByRole("combobox", { name: /Search Status filter/i }) as HTMLInputElement;
    await checkPattern(input, "combobox");

    fireEvent.input(input, { target: { value: "zzz" } });
    expect(screen.getByText("No matching options")).toBeTruthy();

    fireEvent.input(input, { target: { value: "gam" } });
    fireEvent.click(screen.getByRole("option", { name: "Gamma" }));
    expect(val()).toBe("gamma");

    fireEvent.click(screen.getByRole("button", { name: "Clear Status filter" }));
    expect(val()).toBe("");
  });
});

describe("ConfirmModal", () => {
  it("passes checkPattern('dialog') and wires cancel and confirm actions", async () => {
    const onClose = vi.fn();
    const onConfirm = vi.fn();
    render(() => (
      <ConfirmModal
        open={true}
        tone="danger"
        title="Delete item?"
        description="This removes the item permanently."
        confirmLabel="Delete"
        onClose={onClose}
        onConfirm={onConfirm}
      />
    ));

    const dialog = document.body.querySelector("dialog");
    expect(dialog).toBeTruthy();
    await checkPattern(dialog!, "dialog");

    fireEvent.click(screen.getByRole("button", { name: "Delete", hidden: true }));
    expect(onConfirm).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Cancel", hidden: true }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("renders modal-level error and disables actions while loading", () => {
    const onClose = vi.fn();
    const onConfirm = vi.fn();
    render(() => (
      <ConfirmModal
        open={true}
        title="Archive record?"
        error="Request failed."
        loading
        onClose={onClose}
        onConfirm={onConfirm}
      />
    ));

    expect(screen.getByText("Request failed.")).toBeTruthy();
    const btn = screen.getByRole("button", { name: "Working...", hidden: true }) as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
  });
});

describe("IconStepper", () => {
  it("renders circular icon nodes without bare digits and supports step click", () => {
    const onStepClick = vi.fn();
    render(() => (
      <IconStepper
        ariaLabel="Workflow progress"
        checkWhenCompleted
        onStepClick={onStepClick}
        steps={[
          { id: "draft", label: "Draft", detail: "Jan 1", state: "completed", icon: Calendar },
          { id: "review", label: "Review", detail: "Pending", state: "active", icon: Clock },
          { id: "done", label: "Complete", detail: "Waiting", state: "upcoming", icon: CheckBold },
        ]}
      />
    ));

    const list = screen.getByRole("list", { name: "Workflow progress" });
    const items = list.querySelectorAll("li");
    expect(items.length).toBe(3);
    expect(items[1].getAttribute("aria-current")).toBe("step");
    expect(items[0].getAttribute("data-step-state")).toBe("completed");
    expect(items[2].getAttribute("data-step-state")).toBe("upcoming");

    fireEvent.click(screen.getByRole("button", { name: "Draft (completed)" }));
    expect(onStepClick).toHaveBeenCalledTimes(1);
  });
});

describe("ScrollableTabs", () => {
  it("passes checkPattern('tabs'), renders badges, and handles arrow key navigation", async () => {
    const [active, setActive] = createSignal("overview");
    const { container } = render(() => (
      <ScrollableTabs
        ariaLabel="Settings sections"
        activeKey={active()}
        onChange={setActive}
        tabs={[
          { key: "overview", label: "Overview" },
          { key: "alerts", label: "Alerts", count: 3, badgeTone: "danger" },
          { key: "billing", label: "History" },
        ]}
      />
    ));

    await checkPattern(container, "tabs");
    const first = screen.getByRole("tab", { name: "Overview" });
    first.focus();
    fireEvent.keyDown(first, { key: "ArrowRight" });
    expect(active()).toBe("alerts");

    const alertsTab = screen.getByRole("tab", { name: /Alerts/i });
    expect(alertsTab.getAttribute("aria-selected")).toBe("true");
    expect(screen.getByText("3").getAttribute("data-tone")).toBe("danger");

    fireEvent.keyDown(alertsTab, { key: "End" });
    expect(active()).toBe("billing");
  });
});

describe("syncRowClass", () => {
  it("returns distinct theme-tokenized row classes for each sync state", () => {
    expect(syncRowClass("pending")).toBe("ksui-sync-row-pending");
    expect(syncRowClass("syncing")).toBe("ksui-sync-row-syncing");
    expect(syncRowClass("failed")).toBe("ksui-sync-row-failed");
    expect(syncRowClass("conflict")).toBe("ksui-sync-row-conflict");
    expect(syncRowClass("synced")).toBe("ksui-sync-row-synced");
    expect(document.getElementById("ksui-sync-row-style")).toBeTruthy();
  });
});

describe("DataTable upgrades", () => {
  it("uses themed Select instead of native <select> and exposes aria-labels", async () => {
    const { container } = render(() => (
      <DataTable
        data={ROWS}
        columns={COLUMNS}
        paging
        searching
        pageLength={5}
        lengthMenu={[5, 10, 25]}
        searchPlaceholder="Search items..."
      />
    ));

    expect(container.querySelector("select")).toBeNull();
    expect(screen.getByRole("textbox", { name: "Search items..." })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Previous page" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Next page" })).toBeTruthy();

    const pageSize = screen.getByTestId("datatable-page-size");
    expect(pageSize.getAttribute("aria-label")).toBe("Rows per page");
    await checkPattern(pageSize, "combobox", { skipKeyboard: true });

    fireEvent.click(pageSize);
    fireEvent.click(screen.getByRole("option", { name: "10 per page" }));
    expect(container.querySelectorAll("tbody tr").length).toBe(10);
  });

  it("renders default EmptyState with SVG art when rows are empty", () => {
    render(() => (
      <DataTable
        data={[]}
        columns={COLUMNS}
        emptyTitle="Nothing here yet"
        emptyDescription="Create an entry to populate this table."
      />
    ));

    expect(screen.getByTestId("empty-state-default-art")).toBeTruthy();
    expect(screen.getByText("Nothing here yet")).toBeTruthy();
    expect(screen.getByText("Create an entry to populate this table.")).toBeTruthy();
  });
});
