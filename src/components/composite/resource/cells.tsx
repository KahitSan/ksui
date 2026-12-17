// Column-cell rendering for the datatable. One pure function maps a column's
// declared render hint (title / enum / status / text) to its cell markup.
import type { JSX } from "solid-js";
import StatusPill from "../../base/StatusPill";
import type { ResourceRow, ResourceUiSpec, UiColumn } from "./spec";

export interface RenderCellOptions {
  /** Omit the active-state StatusPill when the table is already filtered to active rows. */
  omitActiveStatus?: boolean;
}

/** Render a single cell for `column` from `row`. `onTitleClick` opens detail. */
export function renderCell(
  spec: ResourceUiSpec,
  column: UiColumn,
  row: ResourceRow,
  onTitleClick: (id: number) => void,
  options?: RenderCellOptions,
): JSX.Element | string {
  const r = column.render;
  const raw = row[column.key];
  switch (r.type) {
    case "title":
      return (
        <button
          data-testid={`${spec.testIdPrefix}-row-${row.id}`}
          class="text-left text-[var(--ks-fg,#ffffff)] hover:text-[var(--ks-accent,#fbbf24)] transition-colors cursor-pointer"
          onClick={() => onTitleClick(row.id)}
        >
          {String(raw ?? "")}
        </button>
      );
    case "enum": {
      const key = String(raw ?? "");
      return <span class="text-[var(--ks-fg-muted,#a1a1aa)] text-sm capitalize">{r.labels[key] || key}</span>;
    }
    case "status": {
      const active = Boolean(raw);
      if (active && options?.omitActiveStatus) return "";
      const arm = active ? r.active : r.inactive;
      return <StatusPill label={arm.label} tone={arm.tone} />;
    }
    case "text":
    default: {
      const cls =
        r.type === "text" && r.muted
          ? "text-[var(--ks-fg-subtle,#71717a)] text-sm"
          : "text-[var(--ks-fg-muted,#a1a1aa)] text-sm";
      const text = raw === null || raw === undefined || raw === "" ? "—" : String(raw);
      return <span class={cls}>{text}</span>;
    }
  }
}
