// Entity detail layout for ResourcePage: identity strip with Avatar monogram
// and a calm 2-column metadata grid (1 column on mobile, full-width for long text).
import { For, Show, createMemo } from "solid-js";
import Avatar from "../../base/Avatar";
import StatusPill from "../../base/StatusPill";
import { ensureResourceModalStyles } from "./resource-modal-styles";
import type { ResourceRow, UiDetailRow, UiDetailValue } from "./spec";

const LONG_LABEL_PATTERN = /address|notes?|description|remarks?/i;

function resolveDetailValue(row: ResourceRow, value: UiDetailValue): string | null {
  const raw = row[value.key];
  switch (value.type) {
    case "enum": {
      const key = String(raw ?? "");
      return value.labels[key] || key || null;
    }
    case "status":
      return raw ? value.active : value.inactive;
    case "datetime":
      return raw ? new Date(String(raw)).toLocaleString() : null;
    case "field":
    default: {
      if (raw === null || raw === undefined) return null;
      const text = String(raw).trim();
      return text.length > 0 ? text : null;
    }
  }
}

export interface ResourceEntityDetailProps {
  titleField: string;
  rows: readonly UiDetailRow[];
  row: ResourceRow;
}

export function ResourceEntityDetail(props: ResourceEntityDetailProps) {
  ensureResourceModalStyles();
  const displayName = createMemo(() => {
    const raw = props.row[props.titleField];
    const text = raw === null || raw === undefined ? "" : String(raw).trim();
    return text || "Details";
  });

  // Show status pill in the identity strip only when the record is in a
  // non-default (inactive) state so active defaults stay visually calm.
  const exceptionalStatus = createMemo(() => {
    for (const item of props.rows) {
      if (item.value.type === "status" && !props.row[item.value.key]) {
        return item.value.inactive;
      }
    }
    return null;
  });

  const secondaryLabel = createMemo(() => {
    for (const item of props.rows) {
      if (item.value.type === "enum") {
        return resolveDetailValue(props.row, item.value);
      }
    }
    return null;
  });

  const gridRows = createMemo(() =>
    props.rows.map((item) => {
      const text = resolveDetailValue(props.row, item.value);
      const isLong =
        LONG_LABEL_PATTERN.test(item.label) || (text !== null && text.length > 60);
      return { label: item.label, text, isLong };
    }),
  );

  const lastOddIndex = createMemo(() => {
    const items = gridRows();
    const shortIndices: number[] = [];
    items.forEach((item, idx) => {
      if (!item.isLong) shortIndices.push(idx);
    });
    return shortIndices.length % 2 === 1 ? shortIndices[shortIndices.length - 1] : -1;
  });

  return (
    <div class="ksui-resource-detail space-y-5" data-testid="resource-entity-detail">
      <div class="ksui-resource-detail-identity flex items-center justify-between gap-3 border-b border-[var(--ks-border,rgba(39,39,42,0.5))] pb-4">
        <div class="ksui-resource-detail-identity__left flex items-center gap-3 min-w-0">
          <div class="ksui-resource-detail-avatar shrink-0">
            <Avatar name={displayName()} size="lg" />
          </div>
          <div class="min-w-0">
            <div class="flex items-center gap-2 flex-wrap">
              <h3 class="ksui-resource-detail-title m-0 text-base font-semibold text-[var(--ks-fg,#ffffff)] truncate">
                {displayName()}
              </h3>
              <Show when={exceptionalStatus()}>
                {(label) => <StatusPill label={label()} tone="neutral" />}
              </Show>
            </div>
            <Show when={secondaryLabel()}>
              {(label) => (
                <p class="ksui-resource-detail-subtitle m-0 mt-0.5 text-xs text-[var(--ks-fg-muted,#a1a1aa)] truncate">
                  {label()}
                </p>
              )}
            </Show>
          </div>
        </div>
      </div>

      <dl class="ksui-resource-detail-grid m-0 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
        <For each={gridRows()}>
          {(item, idx) => (
            <div
              class={`ksui-resource-detail-item min-w-0 border-b border-[var(--ks-border,rgba(39,39,42,0.5))] pb-2.5 ${
                item.isLong || idx() === lastOddIndex() ? "ksui-resource-span-2 sm:col-span-2" : ""
              }`}
            >
              <dt class="ksui-resource-detail-label text-[11px] font-medium uppercase tracking-wider text-[var(--ks-fg-muted,#a1a1aa)]">
                {item.label}
              </dt>
              <dd class="ksui-resource-detail-value m-0 mt-1 text-sm text-[var(--ks-fg,#ffffff)] break-words">
                <Show
                  when={item.text !== null}
                  fallback={
                    <span class="ksui-resource-detail-empty text-[var(--ks-fg-subtle,#71717a)]">None</span>
                  }
                >
                  {item.text}
                </Show>
              </dd>
            </div>
          )}
        </For>
      </dl>
    </div>
  );
}
