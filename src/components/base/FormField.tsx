// FormField is a small presentational wrapper for a labeled form control. It
// renders a label above the control, the control itself (passed as children),
// and an optional hint line below. Copied faithfully from the packages plugin
// remote UI atoms; behavior is unchanged.

import { Show } from "solid-js";
import type { JSX } from "solid-js";

export interface FormFieldProps {
  label: string;
  id?: string;
  children: JSX.Element;
  hint?: string;
  error?: string;
  errorId?: string;
}

export default function FormField(props: FormFieldProps) {
  return (
    <div>
      <label for={props.id} class="block text-xs text-[var(--ks-fg-subtle,#71717a)] mb-1">{props.label}</label>
      {props.children}
      <Show when={props.error}>
        <p id={props.errorId} role="alert" class="mt-1 text-xs text-[var(--ks-danger-fg,#f87171)]">{props.error}</p>
      </Show>
      <Show when={!props.error && props.hint}>
        <p class="text-[10px] text-[var(--ks-fg-subtle,#71717a)] mt-1">{props.hint}</p>
      </Show>
    </div>
  );
}
