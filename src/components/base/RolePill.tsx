import { Show, type JSX } from "solid-js";
import X from "../../icons/x";

export type RolePillTone = "neutral" | "accent" | "info" | "success" | "warning" | "danger";

const TONE_DOT: Record<RolePillTone, string> = {
  neutral: "var(--ks-fg-subtle,#71717a)",
  accent: "var(--ks-accent,#fbbf24)",
  info: "var(--ks-info,#38bdf8)",
  success: "var(--ks-success,#10b981)",
  warning: "var(--ks-warning,#f59e0b)",
  danger: "var(--ks-danger,#ef4444)",
};

export interface RolePillProps {
  /** Role label text. Normalized to Title Case when all-caps or snake_case. */
  label: string;
  /** Optional explicit CSS color for the 6px leading dot (overrides `tone`). */
  dotColor?: string;
  /** Optional semantic tone for the 6px leading dot when `dotColor` is omitted. */
  tone?: RolePillTone;
  /** Optional remove handler; renders a compact accessible `×` button when set. */
  onRemove?: (e: MouseEvent) => void;
  /** Custom accessible label for the remove button. Defaults to `Remove <label>`. */
  removeLabel?: string;
  /** Extra classes on the pill container. */
  class?: string;
  testId?: string;
}

/**
 * Normalize legacy code strings (`SUPERUSER`, `office_staff`) to Title Case
 * while preserving already mixed-case custom labels (`Front Desk`, `IT Admin`).
 */
export function formatRoleLabel(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith("@")) return trimmed;
  const hasUnderscore = trimmed.includes("_");
  const isAllUpper = trimmed === trimmed.toUpperCase() && trimmed !== trimmed.toLowerCase();
  const isAllLower = trimmed === trimmed.toLowerCase() && trimmed !== trimmed.toUpperCase();
  if (!hasUnderscore && !isAllUpper && !isAllLower) return trimmed;
  return trimmed
    .replace(/_/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

/**
 * Calm, neutral role badge with an optional 6px colored dot and optional remove action.
 * Uses theme tokens so light and dark themes stay readable without loud fills.
 */
export default function RolePill(props: RolePillProps): JSX.Element {
  const displayLabel = () => formatRoleLabel(props.label);
  const dot = () => props.dotColor || (props.tone ? TONE_DOT[props.tone] : undefined);

  return (
    <span
      data-testid={props.testId}
      class={`inline-flex items-center gap-1.5 rounded-md border border-[var(--ks-border,rgba(39,39,42,0.5))] bg-[var(--ks-surface-raised,#1a1a1a)] px-2 py-0.5 text-xs font-medium leading-4 text-[var(--ks-fg-muted,#a1a1aa)] ${props.class ?? ""}`}
    >
      <Show when={dot()}>
        {(color) => (
          <span
            class="w-1.5 h-1.5 rounded-full shrink-0"
            style={{ background: color() }}
            aria-hidden="true"
          />
        )}
      </Show>
      <span class="truncate">{displayLabel()}</span>
      <Show when={props.onRemove}>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            props.onRemove?.(e);
          }}
          aria-label={props.removeLabel ?? `Remove ${displayLabel()}`}
          class="ml-0.5 inline-flex items-center justify-center rounded-sm text-[var(--ks-fg-subtle,#71717a)] hover:text-[var(--ks-fg,#ffffff)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--ks-accent,#fbbf24)] transition-colors cursor-pointer shrink-0"
        >
          <X size={10} aria-hidden="true" />
        </button>
      </Show>
    </span>
  );
}
