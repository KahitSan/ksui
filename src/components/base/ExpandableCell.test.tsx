import { describe, expect, it, vi } from "vitest";
import { createSignal } from "solid-js";
import { render, screen, fireEvent } from "@solidjs/testing-library";
import ExpandableCell from "./ExpandableCell";
import { DataTable, type DataTableColumn } from "./DataTable";

describe("ExpandableCell", () => {
  it("hides the caret when text does not overflow and alwaysShowCaret is false", () => {
    render(() => <ExpandableCell text="Short" />);
    expect(screen.getByText("Short")).toBeTruthy();
    expect(screen.queryByTestId("expandable-cell-caret")).toBeNull();
  });

  it("shows the caret when primary text overflows and toggles expanded state", async () => {
    const origScroll = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "scrollWidth");
    const origClient = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "clientWidth");
    Object.defineProperty(HTMLElement.prototype, "scrollWidth", {
      configurable: true,
      get() {
        return this.classList?.contains("ksui-expandable-primary") ? 360 : 120;
      },
    });
    Object.defineProperty(HTMLElement.prototype, "clientWidth", {
      configurable: true,
      get() {
        return 120;
      },
    });

    try {
      render(() => (
        <ExpandableCell
          text="A long primary description that overflows the cell width"
          secondary={() => <span>Additional note line for this record</span>}
        />
      ));
      const root = screen.getByTestId("expandable-cell");
      const caret = screen.getByTestId("expandable-cell-caret");
      const primary = root.querySelector(".ksui-expandable-primary")!;
      // Caret must precede primary text in DOM order (left of text).
      expect(Boolean(caret.compareDocumentPosition(primary) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);
      expect(root.getAttribute("data-expanded")).toBe("false");
      expect(caret.getAttribute("aria-expanded")).toBe("false");
      expect(caret.getAttribute("aria-label")).toBe("Expand details");

      await fireEvent.click(caret);
      expect(root.getAttribute("data-expanded")).toBe("true");
      expect(caret.getAttribute("aria-expanded")).toBe("true");
      expect(caret.getAttribute("aria-label")).toBe("Collapse details");
      expect(screen.getByText("Additional note line for this record")).toBeTruthy();

      await fireEvent.keyDown(caret, { key: "Enter" });
      expect(root.getAttribute("data-expanded")).toBe("false");

      await fireEvent.keyDown(caret, { key: " " });
      expect(root.getAttribute("data-expanded")).toBe("true");
    } finally {
      if (origScroll) Object.defineProperty(HTMLElement.prototype, "scrollWidth", origScroll);
      if (origClient) Object.defineProperty(HTMLElement.prototype, "clientWidth", origClient);
    }
  });

  it("supports alwaysShowCaret, hasMoreDetails, and controlled expansion", async () => {
    const [open, setOpen] = createSignal(false);
    render(() => (
      <ExpandableCell
        text="Summary"
        hasMoreDetails
        expanded={open()}
        onExpandedChange={setOpen}
        expandLabel="Show summary"
        collapseLabel="Hide summary"
      />
    ));
    const caret = screen.getByRole("button", { name: "Show summary" });
    await fireEvent.click(caret);
    expect(open()).toBe(true);
    expect(screen.getByRole("button", { name: "Hide summary" })).toBeTruthy();
  });

  it("stops click propagation so DataTable onRowClick does not fire", async () => {
    type Row = { id: number; description: string };
    const onRowClick = vi.fn();
    const columns: DataTableColumn<Row>[] = [
      {
        data: "description",
        title: "Description",
        render: (val) => (
          <ExpandableCell
            text={String(val ?? "")}
            secondary={() => <span>Extra note details</span>}
            alwaysShowCaret
          />
        ),
      },
    ];
    const data: Row[] = [{ id: 1, description: "Line item description" }];

    render(() => <DataTable columns={columns} data={data} onRowClick={onRowClick} />);

    const caret = screen.getByTestId("expandable-cell-caret");
    await fireEvent.click(caret);
    expect(onRowClick).not.toHaveBeenCalled();
    expect(screen.getByTestId("expandable-cell").getAttribute("data-expanded")).toBe("true");

    await fireEvent.click(screen.getByText("Line item description"));
    expect(onRowClick).toHaveBeenCalledTimes(1);
  });

  it("auto-wraps plain string columns when DataTableColumn.expandable is true", () => {
    type Row = { id: number; note: string };
    const columns: DataTableColumn<Row>[] = [
      { data: "note", title: "Note", expandable: true },
    ];
    const data: Row[] = [{ id: 1, note: "Plain expandable text" }];
    const { container } = render(() => <DataTable columns={columns} data={data} />);
    const td = container.querySelector("td.ksui-datatable-td-expandable");
    expect(td).toBeTruthy();
    expect(screen.getByTestId("expandable-cell").textContent).toContain("Plain expandable text");
  });
});
