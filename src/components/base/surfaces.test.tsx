import { describe, expect, it } from "vitest";
import { render } from "@solidjs/testing-library";
import { DataTable } from "./DataTable";
import KpiCard from "./KpiCard";
import Modal from "./Modal";

const css = (id: string) => document.getElementById(id)?.textContent ?? "";
const rules = (id: string, selector: RegExp) =>
  css(id).split("\n").filter((line) => selector.test(line)).join("\n");

// Cards and modals share one flat theme color, so a gradient or amber default here is a regression.
describe("surface defaults", () => {
  it("paints modal panels flat with a neutral border", () => {
    render(() => <Modal onClose={() => {}}>content</Modal>);
    const panels = rules("ksui-modal-style", /^\.ksui-modal(-sheet)?-card\{/);
    expect(panels.split("\n")).toHaveLength(2);
    for (const panel of panels.split("\n")) {
      expect(panel).toContain("background:var(--ksui-modal-bg,var(--ks-overlay-surface,#18181b))");
      expect(panel).toContain("border:1px solid var(--ksui-modal-border,var(--ks-border-strong,#3f3f46))");
      expect(panel).not.toContain("gradient");
    }
    expect(css("ksui-modal-style")).toContain(
      ".ksui-modal-card.danger{border-color:var(--ksui-modal-border-danger,rgba(239,68,68,0.3));}",
    );
    expect(css("ksui-modal-style")).toContain(
      ".ksui-modal-sheet-card.danger{border-color:var(--ksui-modal-border-danger,rgba(239,68,68,0.3));}",
    );
  });

  it("paints the data table card with the same flat color", () => {
    render(() => <DataTable columns={[{ data: "name" }]} data={[{ name: "Alpha" }]} />);
    const card = rules("ksui-datatable-style", /^\.ksui-datatable\{/);
    expect(card).toContain("background:var(--ksui-dt-card-bg,var(--ks-overlay-surface,#18181b))");
    expect(card).not.toContain("gradient");
  });

  it("paints the KPI card with the same flat color", () => {
    const { container } = render(() => <KpiCard label="Revenue" value="1" tone="info" icon={() => <svg />} />);
    const card = container.firstElementChild?.getAttribute("class") ?? "";
    expect(card).toContain("bg-[var(--ks-overlay-surface,#18181b)]");
    expect(card).not.toContain("gradient");
  });
});
