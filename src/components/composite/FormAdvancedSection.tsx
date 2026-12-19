// The advanced-fields section of the transaction create/edit form: the Tax
// type 4-way toggle + VAT/EWT breakdown preview, the EWT checkbox/quick-pick
// chips/rate input, and the Private-transaction sharing panel.

import { For, Show, createEffect, createSignal, untrack } from "solid-js";
import Lock from "../../icons/lock";
import SegmentedFilter from "../base/SegmentedFilter";
import Tooltip from "../base/Tooltip";
import { formatPHP } from "../../utils/formatPHP";
import type { TransactionOrgMember, TransactionShareableRole } from "./TransactionForm";

export interface TaxSnapshot {
  /** Saved net-of-VAT base amount (subtotal). */
  subtotal?: number | null;
  /** Saved VAT amount. */
  taxAmount?: number | null;
  /** Saved expanded withholding tax amount. */
  ewtAmount?: number | null;
  /** Saved net cash or cheque amount deducted/received. */
  netAmount?: number | null;
  /** Optional saved gross invoice total (defaults to subtotal + taxAmount). */
  grossAmount?: number | null;
}

export interface TaxBreakdown {
  base: number;
  vat: number;
  invoiceTotal: number;
  ewt: number;
  netCash: number;
}

export const EWT_QUICK_RATES = [
  { rate: "1", label: "1% Goods" },
  { rate: "2", label: "2% Services" },
  { rate: "5", label: "5% Rent" },
  { rate: "10", label: "10%" },
  { rate: "15", label: "15%" },
] as const;

const round2 = (n: number): number => Math.round((n + Number.EPSILON) * 100) / 100;

/** Computes VAT and EWT from the VAT-exclusive base, never from the gross total. */
export function computeTaxBreakdown(
  amount: number,
  taxType: string,
  hasEwt: boolean,
  ewtRate: number
): TaxBreakdown {
  const safeAmount = Number.isFinite(amount) && amount > 0 ? amount : 0;
  const safeRate = Number.isFinite(ewtRate) && ewtRate > 0 ? ewtRate : 0;

  let base: number;
  let vat: number;
  let invoiceTotal: number;

  if (taxType === "vat_inclusive") {
    base = round2(safeAmount / 1.12);
    vat = round2(safeAmount - base);
    invoiceTotal = round2(safeAmount);
  } else if (taxType === "vat_exclusive") {
    base = round2(safeAmount);
    vat = round2(safeAmount * 0.12);
    invoiceTotal = round2(base + vat);
  } else {
    base = round2(safeAmount);
    vat = 0;
    invoiceTotal = round2(safeAmount);
  }

  const ewt = hasEwt && safeRate > 0 ? round2((base * safeRate) / 100) : 0;
  const netCash = round2(invoiceTotal - ewt);

  return { base, vat, invoiceTotal, ewt, netCash };
}

function InfoTip(props: { label: string; content: string }) {
  return (
    <Tooltip content={props.content} wrap align="start">
      <button
        type="button"
        aria-label={props.label}
        class="inline-flex h-5 w-5 shrink-0 cursor-help items-center justify-center rounded border border-[var(--ks-border-strong,#3f3f46)] bg-[var(--ks-surface-raised,#1a1a1a)] font-serif text-[11px] italic leading-none text-[var(--ks-fg-muted,#a1a1aa)] transition-colors hover:text-[var(--ks-fg,#ffffff)]"
      >
        i
      </button>
    </Tooltip>
  );
}

interface SnapshotBaseline {
  amount: string;
  taxType: string;
  hasEwt: boolean;
  ewtRate: string;
}

export interface FormAdvancedSectionProps {
  amount: string;
  category: string;
  taxType: string;
  setTaxType: (v: string) => void;
  hasEwt: boolean;
  setHasEwt: (v: boolean) => void;
  ewtRate: string;
  setEwtRate: (v: string) => void;
  savedTaxSnapshot?: TaxSnapshot | null;
  isPrivate: boolean;
  setIsPrivate: (v: boolean) => void;
  sharedWith: string[];
  setSharedWith: (v: string[]) => void;
  sharedRoleCodes: string[];
  setSharedRoleCodes: (v: string[]) => void;
  orgMembers: TransactionOrgMember[];
  shareableRoles: TransactionShareableRole[];
  canShare: boolean;
}

export default function FormAdvancedSection(props: FormAdvancedSectionProps) {
  const [baseline, setBaseline] = createSignal<SnapshotBaseline | null>(null);
  let trackedSnapshotKey: string | null = null;

  // Key by value so inline object literals never reset the baseline on re-read,
  // and untrack input reads so user edits do not recapture the snapshot.
  createEffect(() => {
    const snap = props.savedTaxSnapshot;
    const key = snap
      ? `${snap.subtotal ?? ""}|${snap.taxAmount ?? ""}|${snap.ewtAmount ?? ""}|${snap.netAmount ?? ""}|${snap.grossAmount ?? ""}`
      : null;
    if (key === trackedSnapshotKey) return;
    trackedSnapshotKey = key;
    if (key !== null) {
      setBaseline(
        untrack(() => ({
          amount: props.amount,
          taxType: props.taxType,
          hasEwt: props.hasEwt,
          ewtRate: props.ewtRate,
        }))
      );
    } else {
      setBaseline(null);
    }
  });

  const usingSnapshot = () => {
    const snap = props.savedTaxSnapshot;
    const base = baseline();
    if (!snap || !base) return false;
    return (
      props.amount === base.amount &&
      props.taxType === base.taxType &&
      props.hasEwt === base.hasEwt &&
      props.ewtRate === base.ewtRate
    );
  };

  const isVatTaxType = () =>
    props.taxType === "vat_inclusive" || props.taxType === "vat_exclusive";

  const isExpenseLike = () =>
    props.category === "expense" || props.category === "payable";

  const breakdown = (): TaxBreakdown => {
    const amt = parseFloat(props.amount);
    const rate = parseFloat(props.ewtRate);
    const computed = computeTaxBreakdown(amt, props.taxType, props.hasEwt, rate);
    if (!usingSnapshot()) return computed;

    const snap = props.savedTaxSnapshot!;
    const base = snap.subtotal ?? computed.base;
    const vat = snap.taxAmount ?? computed.vat;
    const invoiceTotal = snap.grossAmount ?? round2(base + vat);
    const ewt = snap.ewtAmount ?? computed.ewt;
    const netCash = snap.netAmount ?? round2(invoiceTotal - ewt);
    return { base, vat, invoiceTotal, ewt, netCash };
  };

  const showBreakdown = () => {
    if (usingSnapshot()) {
      return isVatTaxType() || (props.hasEwt && breakdown().ewt > 0);
    }
    const amt = parseFloat(props.amount);
    if (!Number.isFinite(amt) || amt <= 0) return false;
    const rate = parseFloat(props.ewtRate);
    const hasValidEwt =
      isExpenseLike() && props.hasEwt && Number.isFinite(rate) && rate > 0;
    return isVatTaxType() || hasValidEwt;
  };

  const showEwtRows = () =>
    isExpenseLike() &&
    props.hasEwt &&
    (usingSnapshot()
      ? breakdown().ewt > 0
      : Number.isFinite(parseFloat(props.ewtRate)) && parseFloat(props.ewtRate) > 0);

  return (
    <div data-testid="advanced-fields-container" class="space-y-3">
      <div class="rounded-lg border border-[color-mix(in_srgb,var(--ks-border-strong,#3f3f46)_50%,transparent)] bg-[var(--ks-overlay-surface,#18181b)] p-3">
        <div class="mb-1.5 flex items-center gap-1.5">
          <span class="text-xs text-[var(--ks-fg-subtle,#71717a)]">Tax</span>
          <InfoTip
            label="Tax type help"
            content="VAT Incl.: 12% VAT is already inside the receipt total. VAT Excl.: 12% VAT is added on top. Exempt: no VAT charged by law. Non-VAT: seller is not VAT-registered."
          />
        </div>
        <SegmentedFilter
          fullWidth
          ariaLabel="Tax type"
          options={[
            { value: "vat_inclusive", label: "VAT Incl." },
            { value: "vat_exclusive", label: "VAT Excl." },
            { value: "vat_exempt", label: "Exempt" },
            { value: "non_vat", label: "Non-VAT" },
          ]}
          value={props.taxType}
          onChange={props.setTaxType}
        />

        <Show when={isExpenseLike()}>
          <div class="mt-3 border-t border-[color-mix(in_srgb,var(--ks-border-strong,#3f3f46)_50%,transparent)] pt-3">
            <div class="flex items-center gap-2">
              <label class="flex cursor-pointer select-none items-center gap-2 text-xs text-[var(--ks-fg-muted,#a1a1aa)]">
                <input
                  type="checkbox"
                  checked={props.hasEwt}
                  onChange={(e) => props.setHasEwt(e.currentTarget.checked)}
                  class="h-4 w-4 cursor-pointer accent-[var(--ks-primary,#c9a961)]"
                />
                <span>Has Expanded Withholding Tax</span>
              </label>
              <InfoTip
                label="Expanded Withholding Tax help"
                content="EWT is computed on the base amount before VAT and deducted from the cash or cheque paid out."
              />
            </div>
            <Show when={props.hasEwt}>
              <div class="mt-2 space-y-2">
                <div>
                  <span class="mb-1 block text-xs text-[var(--ks-fg-subtle,#71717a)]">
                    EWT rate (%)
                  </span>
                  <div class="mb-2 flex flex-wrap gap-1.5">
                    <For each={EWT_QUICK_RATES}>
                      {(chip) => {
                        const selected = () =>
                          parseFloat(props.ewtRate) === parseFloat(chip.rate);
                        return (
                          <button
                            type="button"
                            aria-pressed={selected()}
                            data-testid={`ewt-quick-rate-${chip.rate}`}
                            onClick={() => props.setEwtRate(chip.rate)}
                            class="cursor-pointer rounded-md border px-2 py-1 text-[11px] font-medium transition-colors"
                            classList={{
                              "border-[color-mix(in_srgb,var(--ks-primary,#c9a961)_50%,transparent)] bg-[color-mix(in_srgb,var(--ks-primary,#c9a961)_15%,transparent)] text-[var(--ks-accent,#fbbf24)]":
                                selected(),
                              "border-[var(--ks-border-strong,#3f3f46)] bg-[color-mix(in_srgb,var(--ks-surface-raised,#1a1a1a)_50%,transparent)] text-[var(--ks-fg-muted,#a1a1aa)] hover:text-[var(--ks-fg,#ffffff)]":
                                !selected(),
                            }}
                          >
                            {chip.label}
                          </button>
                        );
                      }}
                    </For>
                  </div>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    max="100"
                    aria-label="EWT rate (%)"
                    data-testid="ewt-rate-input"
                    value={props.ewtRate}
                    onInput={(e) => props.setEwtRate(e.currentTarget.value)}
                    class="w-full rounded-md border border-[var(--ks-border-strong,#3f3f46)] bg-[color-mix(in_srgb,var(--ks-overlay-surface,#18181b)_50%,transparent)] px-3 py-2 text-sm text-[var(--ks-fg,#ffffff)] focus:border-[color-mix(in_srgb,var(--ks-primary,#c9a961)_50%,transparent)] focus:outline-none"
                    placeholder="e.g. 1, 2, 5, 10, 15"
                  />
                </div>
              </div>
            </Show>
          </div>
        </Show>

        <Show when={showBreakdown()}>
          <div
            data-testid="tax-breakdown"
            class="mt-3 space-y-1 border-t border-[var(--ks-border,rgba(39,39,42,0.5))] pt-2.5 text-xs text-[var(--ks-fg-subtle,#71717a)]"
          >
            <Show when={isVatTaxType()}>
              <div class="flex justify-between" data-testid="tax-breakdown-base">
                <span>
                  {props.category === "sale"
                    ? "VATable sales"
                    : "Base amount (before VAT)"}
                </span>
                <span class="tabular-nums">{formatPHP(breakdown().base)}</span>
              </div>
              <div class="flex justify-between" data-testid="tax-breakdown-vat">
                <span>VAT (12%)</span>
                <span class="tabular-nums">{formatPHP(breakdown().vat)}</span>
              </div>
              <div
                class="flex justify-between font-medium text-[var(--ks-fg-muted,#a1a1aa)]"
                data-testid="tax-breakdown-total"
              >
                <span>Invoice total</span>
                <span class="tabular-nums">{formatPHP(breakdown().invoiceTotal)}</span>
              </div>
            </Show>
            <Show when={showEwtRows()}>
              <div class="flex justify-between" data-testid="tax-breakdown-ewt">
                <span>EWT ({parseFloat(props.ewtRate)}%)</span>
                <span class="tabular-nums">-{formatPHP(breakdown().ewt)}</span>
              </div>
              <div
                class="flex justify-between border-t border-[var(--ks-border,rgba(39,39,42,0.5))] pt-1.5 font-semibold text-[var(--ks-fg,#ffffff)]"
                data-testid="tax-breakdown-net"
              >
                <span>Net deducted (after EWT)</span>
                <span class="tabular-nums">{formatPHP(breakdown().netCash)}</span>
              </div>
            </Show>
          </div>
        </Show>
      </div>

      <div
        class="relative rounded-lg border border-[color-mix(in_srgb,var(--ks-border-strong,#3f3f46)_50%,transparent)] bg-[var(--ks-overlay-surface,#18181b)] p-4"
        classList={{ "opacity-60": !props.canShare }}
        title={
          props.canShare
            ? undefined
            : "Sharing private transactions requires the members.list_basic permission."
        }
      >
        <div class="flex min-h-[44px] items-center justify-between">
          <div class="flex items-center gap-2">
            <Lock size={14} class="text-[var(--ks-fg-subtle,#71717a)]" />
            <span class="text-sm text-[var(--ks-fg-muted,#a1a1aa)]">
              Private transaction
            </span>
            <InfoTip
              label="Private transaction help"
              content={
                props.canShare
                  ? "Hidden from others unless you share it with a role or specific people."
                  : "Locked: needs members.list_basic permission."
              }
            />
          </div>
          <button
            type="button"
            disabled={!props.canShare}
            aria-label="Toggle private transaction"
            onClick={() => {
              if (!props.canShare) return;
              props.setIsPrivate(!props.isPrivate);
            }}
            class="ks-theme-toggle shrink-0"
            classList={{ "cursor-not-allowed": !props.canShare }}
          >
            <span
              class="ks-theme-toggle-track"
              data-active={props.isPrivate ? "" : undefined}
            >
              <span class="ks-theme-toggle-icon ks-theme-toggle-icon-moon">
                <Lock size={12} />
              </span>
              <span class="ks-theme-toggle-icon ks-theme-toggle-icon-sun">
                <Lock size={12} />
              </span>
            </span>
          </button>
        </div>

        <Show when={props.isPrivate && props.canShare}>
          <div class="mt-4 border-t border-[color-mix(in_srgb,var(--ks-border-strong,#3f3f46)_50%,transparent)] pt-3">
            <p class="mb-3 text-[10px] text-[var(--ks-fg-subtle,#71717a)]">
              Always visible to:{" "}
              <span class="text-[var(--ks-fg-muted,#a1a1aa)]">
                you (creator), org admins, superusers
              </span>
            </p>

            <span class="mb-2 block text-xs text-[var(--ks-fg-subtle,#71717a)]">
              Share with role
            </span>
            <div class="mb-3 flex flex-wrap gap-2">
              <For each={props.shareableRoles}>
                {(role) => {
                  const members = () =>
                    Array.isArray(props.orgMembers) ? props.orgMembers : [];
                  const membersInRole = () =>
                    members().filter((m) => m.role === role.code);
                  const selected = () =>
                    props.sharedRoleCodes.includes(role.code);
                  return (
                    <button
                      type="button"
                      onClick={() => {
                        if (selected()) {
                          props.setSharedRoleCodes(
                            props.sharedRoleCodes.filter((c) => c !== role.code)
                          );
                        } else {
                          const roleMemberIds = membersInRole().map(
                            (m) => m.user_id
                          );
                          props.setSharedWith(
                            props.sharedWith.filter(
                              (id) => !roleMemberIds.includes(id)
                            )
                          );
                          props.setSharedRoleCodes([
                            ...props.sharedRoleCodes,
                            role.code,
                          ]);
                        }
                      }}
                      class="min-h-[36px] cursor-pointer rounded-lg border px-3 py-2 text-xs capitalize transition-colors active:opacity-80"
                      classList={{
                        "border-[color-mix(in_srgb,var(--ks-primary,#c9a961)_40%,transparent)] bg-[color-mix(in_srgb,var(--ks-primary,#c9a961)_10%,transparent)] text-[var(--ks-accent,#fbbf24)]":
                          selected(),
                        "border-[var(--ks-border-strong,#3f3f46)] bg-[color-mix(in_srgb,var(--ks-surface-raised,#1a1a1a)_50%,transparent)] text-[var(--ks-fg-muted,#a1a1aa)] hover:border-[var(--ks-border-strong,#3f3f46)]":
                          !selected(),
                      }}
                    >
                      All {role.label}s
                      <Show when={membersInRole().length > 0}>
                        <span class="ml-1 text-[var(--ks-fg-subtle,#71717a)]">
                          ({membersInRole().length})
                        </span>
                      </Show>
                    </button>
                  );
                }}
              </For>
            </div>

            <span class="mb-2 block text-xs text-[var(--ks-fg-subtle,#71717a)]">
              Or select people
            </span>
            <div class="max-h-[150px] space-y-0.5 overflow-y-auto">
              <For
                each={(Array.isArray(props.orgMembers)
                  ? props.orgMembers
                  : []
                ).filter((m) => m.role !== "admin")}
              >
                {(m) => {
                  const coveringRole = () =>
                    props.shareableRoles.find(
                      (r) =>
                        r.code === m.role &&
                        props.sharedRoleCodes.includes(r.code)
                    );
                  const checked = () =>
                    props.sharedWith.includes(m.user_id) || !!coveringRole();
                  return (
                    <label
                      class="flex min-h-[40px] items-center gap-3 rounded-lg px-2 py-2 text-sm transition-colors"
                      classList={{
                        "cursor-pointer text-[var(--ks-fg-muted,#a1a1aa)] hover:bg-[color-mix(in_srgb,var(--ks-surface-raised,#1a1a1a)_30%,transparent)] active:bg-[color-mix(in_srgb,var(--ks-surface-raised,#1a1a1a)_50%,transparent)]":
                          !coveringRole(),
                        "cursor-not-allowed bg-[color-mix(in_srgb,var(--ks-overlay-surface,#18181b)_40%,transparent)] text-[var(--ks-fg-subtle,#71717a)]":
                          !!coveringRole(),
                      }}
                    >
                      <div
                        class="flex h-5 w-5 shrink-0 items-center justify-center rounded border-2 transition-colors"
                        classList={{
                          "border-[var(--ks-primary,#c9a961)] bg-[var(--ks-primary,#c9a961)]":
                            checked() && !coveringRole(),
                          "border-[color-mix(in_srgb,var(--ks-primary,#c9a961)_40%,transparent)] bg-[color-mix(in_srgb,var(--ks-primary,#c9a961)_40%,transparent)]":
                            checked() && !!coveringRole(),
                          "border-[var(--ks-border-strong,#3f3f46)] bg-transparent":
                            !checked(),
                        }}
                      >
                        <Show when={checked()}>
                          <svg
                            class="h-3 w-3 text-[var(--ks-fg-on-primary,#0a0a0a)]"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                            stroke-width="3"
                          >
                            <path
                              stroke-linecap="round"
                              stroke-linejoin="round"
                              d="M5 13l4 4L19 7"
                            />
                          </svg>
                        </Show>
                      </div>
                      <input
                        type="checkbox"
                        checked={checked()}
                        disabled={!!coveringRole()}
                        onChange={(e) => {
                          if (coveringRole()) return;
                          if (e.target.checked) {
                            props.setSharedWith([
                              ...props.sharedWith,
                              m.user_id,
                            ]);
                          } else {
                            props.setSharedWith(
                              props.sharedWith.filter((id) => id !== m.user_id)
                            );
                          }
                        }}
                        class="sr-only"
                      />
                      <span class="flex-1">{m.name}</span>
                      <Show
                        when={coveringRole()}
                        fallback={
                          <span class="text-[10px] capitalize text-[var(--ks-fg-subtle,#71717a)]">
                            {m.role}
                          </span>
                        }
                      >
                        <span class="text-[10px] text-[color-mix(in_srgb,var(--ks-primary,#c9a961)_70%,transparent)]">
                          via All {coveringRole()!.label}s
                        </span>
                      </Show>
                    </label>
                  );
                }}
              </For>
              <Show
                when={
                  !Array.isArray(props.orgMembers) ||
                  props.orgMembers.length === 0
                }
              >
                <p class="py-2 text-xs text-[var(--ks-fg-subtle,#71717a)]">
                  Loading members...
                </p>
              </Show>
            </div>
          </div>
        </Show>
      </div>
    </div>
  );
}
