// Balanced 2-column form fields for ResourcePage create/edit modals.
// Keeps inputs edge-safe and renders form-wide errors in a bordered danger alert.
import { For, Show, createMemo, untrack } from "solid-js";
import TriangleAlert from "../../../icons/triangle-alert";
import FormField from "../../base/FormField";
import { INPUT_CLASS } from "../../../utils/INPUT_CLASS";
import { ensureResourceModalStyles } from "./resource-modal-styles";
import type { ResourceUiSpec, UiField } from "./spec";

export interface ResourceModalFormProps {
  spec: ResourceUiSpec;
  formId: string;
  values: Record<string, string>;
  setValue: (key: string, value: string) => void;
  error: string;
  onSubmit: () => void;
}

const EDGE_SAFE_INPUT = `${INPUT_CLASS} ksui-resource-input w-full min-w-0 box-border`;

function FieldControl(props: {
  spec: ResourceUiSpec;
  field: UiField;
  value: string;
  setValue: (v: string) => void;
}) {
  const f = untrack(() => props.field);
  const controlId = untrack(() => `${props.spec.testIdPrefix}-field-${f.key}`);
  const testId = untrack(() =>
    f.type === "text" && f.required
      ? `${props.spec.testIdPrefix}-form-${f.key}`
      : undefined,
  );
  return (
    <FormField label={f.label} id={controlId}>
      <Show when={f.type === "select"}>
        <select
          id={controlId}
          data-testid={`${props.spec.testIdPrefix}-form-${f.key}`}
          value={props.value}
          onChange={(e) => props.setValue(e.currentTarget.value)}
          class={`${EDGE_SAFE_INPUT} cursor-pointer`}
          required={f.type === "select" ? f.required : undefined}
        >
          <For each={f.type === "select" ? f.options : []}>
            {(o) => <option value={o.value}>{o.label}</option>}
          </For>
        </select>
      </Show>
      <Show when={f.type === "textarea"}>
        <textarea
          id={controlId}
          value={props.value}
          onInput={(e) => props.setValue(e.currentTarget.value)}
          class={`${EDGE_SAFE_INPUT} resize-none`}
          rows={f.type === "textarea" ? (f.rows ?? 3) : 3}
          placeholder={f.type === "textarea" ? f.placeholder : undefined}
        />
      </Show>
      <Show when={f.type === "text"}>
        <input
          id={controlId}
          type="text"
          data-testid={testId}
          value={props.value}
          onInput={(e) => props.setValue(e.currentTarget.value)}
          class={EDGE_SAFE_INPUT}
          placeholder={f.type === "text" ? f.placeholder : undefined}
          required={f.type === "text" ? f.required : undefined}
        />
      </Show>
    </FormField>
  );
}

export function ResourceModalForm(props: ResourceModalFormProps) {
  ensureResourceModalStyles();
  // Span full width for textareas and the trailing odd single-column field so
  // desktop 2-column grids never leave an orphaned half-width input.
  const lastOddKey = createMemo(() => {
    const singles = props.spec.fields.filter((f) => f.type !== "textarea");
    return singles.length % 2 === 1 ? singles[singles.length - 1]?.key : null;
  });

  const isWide = (field: UiField) =>
    field.type === "textarea" || field.key === lastOddKey();

  return (
    <form
      id={props.formId}
      onSubmit={(e) => {
        e.preventDefault();
        props.onSubmit();
      }}
      class="ksui-resource-form space-y-4"
    >
      <Show when={props.error}>
        <div
          role="alert"
          data-testid={`${props.spec.testIdPrefix}-form-error`}
          class="ksui-resource-alert flex items-start gap-2 rounded-md border border-[var(--ks-danger-border,color-mix(in_srgb,var(--ks-danger,#ef4444)_35%,transparent))] bg-[var(--ks-danger-bg,rgba(239,68,68,0.12))] px-3 py-2 text-sm text-[var(--ks-danger-fg,#f87171)]"
        >
          <TriangleAlert size={16} class="mt-0.5 shrink-0" aria-hidden="true" />
          <span>{props.error}</span>
        </div>
      </Show>

      <div class="ksui-resource-form-grid grid grid-cols-1 sm:grid-cols-2 gap-4">
        <For each={props.spec.fields}>
          {(field) => (
            <div class={isWide(field) ? "ksui-resource-field-cell ksui-resource-span-2 sm:col-span-2 min-w-0" : "ksui-resource-field-cell min-w-0"}>
              <FieldControl
                spec={props.spec}
                field={field}
                value={props.values[field.key] ?? ""}
                setValue={(v) => props.setValue(field.key, v)}
              />
            </div>
          )}
        </For>
      </div>
    </form>
  );
}
