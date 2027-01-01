// The transaction create/edit form: category type picker, SalesBodyEditor mount,
// amount/date/backdate/description, PayeePicker + ref number, subcategory
// createResource + SearchableSelect, payable-details pane, AccountRadioPicker
// wiring, notes, attachments drag/drop/paste/camera + pending-file tiles,
// footer. The advanced fields live in FormAdvancedSection, gated here by the
// `viewMode === "advanced"` <Show>. `simpleMode` hides the Type picker and the
// advanced-fields toggle entirely, for a caller that locks `category` to one
// value and never needs EWT/sharing (e.g. a "record my own expense" surface).

import { batch, createEffect, createSignal, createUniqueId, Show, For, untrack, type JSX } from "solid-js";
import X from "../../icons/x";
import Upload from "../../icons/upload";
import FileIcon from "../../icons/file";
import CalendarDays from "../../icons/calendar-days";
import Paperclip from "../../icons/paperclip";
import Store from "../../icons/store";
import ArrowDownLeft from "../../icons/arrow-down-left";
import ArrowUpRight from "../../icons/arrow-up-right";
import ArrowRightLeft from "../../icons/arrow-right-left";

import FormAdvancedSection, { type TaxSnapshot } from "./FormAdvancedSection";
import SalesBodyEditor, { type SalesLine } from "./SalesBodyEditor";
import TransferFeeChip from "./TransferFeeChip";
import TransactionAccountFields from "./TransactionAccountFields";
import TransactionPayableFields from "./TransactionPayableFields";
import ComboBox from "./ComboBox";
import type { ClientOption, PayeeOption, PayeeKind } from "./picker-types";
import { isValidTin } from "./payee-tin";
import VoucherPicker, { type VoucherOption } from "./VoucherPicker";
import MentionTextarea from "./MentionTextarea";
import SearchableSelect from "./SearchableSelect";
import type { PaymentAccountOption } from "./PaymentAccountPicker";
import CameraCapture from "../base/CameraCapture";
import AddAttachmentTile from "../base/AddAttachmentTile";
import type { ExistingAttachment } from "../base/ExistingAttachmentTile";
import TransactionSavedAttachments, {
  type SavedAttachmentRawHref,
} from "./TransactionSavedAttachments";
import FormField from "../base/FormField";
import DatePicker from "../base/DatePicker";
import Button from "../base/Button";
import { injectCSS } from "../../utils/inject-css";
import {
  type PendingFile,
  createPendingFile,
  revokePendingFile,
} from "../../utils/pending-file";

export type TransactionAccount = PaymentAccountOption & {
  balance?: number | string | null;
};

export interface TransactionOrgMember {
  user_id: string;
  name: string;
  role: string;
}

export interface TransactionShareableRole {
  code: string;
  label: string;
}

export type TransactionAttachment = ExistingAttachment;

// Payee data-wiring for the generic ComboBox engine. Search/create hit the
// host app's /api/payees endpoint directly; `kind` is "customer" for sales
// and "vendor" otherwise. Degrades gracefully — a missing payees endpoint
// surfaces a notice and the free-text fallback (selectedName) still works.
async function searchPayees(
  query: string,
  kind: PayeeKind
): Promise<PayeeOption[]> {
  const params = new URLSearchParams({ status: "active", limit: "20", kind });
  if (query) params.set("search", query);
  const r = await fetch(`/api/payees?${params.toString()}`, {
    credentials: "include",
  });
  if (!r.ok) {
    if (r.status === 403) throw new Error("Permission denied");
    if (r.status === 404)
      throw new Error("Payees module isn't available — type a name instead");
    throw new Error("Failed to load");
  }
  const json = (await r.json()) as { data?: PayeeOption[] };
  return json.data ?? [];
}

async function createPayee(
  name: string,
  kind: PayeeKind
): Promise<PayeeOption> {
  const res = await fetch("/api/payees", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, kind }),
  });
  if (!res.ok && res.status !== 200) {
    const body = (await res
      .json()
      .catch(() => ({ error: "Failed to create payee" }))) as {
      error?: string;
    };
    throw new Error(body.error || "Failed to create payee");
  }
  return (await res.json()) as PayeeOption;
}

async function loadPayee(id: number): Promise<PayeeOption | null> {
  const r = await fetch(`/api/payees/${id}`, { credentials: "include" });
  if (!r.ok) return null;
  const json = (await r.json()) as PayeeOption & { data?: PayeeOption };
  return json.data ?? json;
}

function payeeSecondary(p: PayeeOption): string | null {
  if (!p.default_subcategory && p.kind === "vendor") return null;
  return (
    [p.kind === "vendor" ? null : p.kind, p.default_subcategory]
      .filter(Boolean)
      .join(" · ") || null
  );
}

type IconComponent = (props: { size?: number; class?: string }) => import("solid-js").JSX.Element;

const CATEGORY_TONE: Record<
  string,
  { tone: "emerald" | "red" | "blue" | "amber"; icon: IconComponent }
> = {
  sale: { tone: "emerald", icon: ArrowDownLeft },
  expense: { tone: "red", icon: ArrowUpRight },
  payable: { tone: "amber", icon: CalendarDays },
  business: { tone: "blue", icon: ArrowRightLeft },
};

const TONE_CLASSES: Record<
  "emerald" | "red" | "blue" | "amber",
  { bg: string; text: string; border: string }
> = {
  emerald: {
    bg: "bg-[color-mix(in_srgb,var(--ks-success,#10b981)_10%,transparent)]",
    text: "text-[var(--ks-success-fg,#34d399)]",
    border: "border-[color-mix(in_srgb,var(--ks-success,#10b981)_30%,transparent)]",
  },
  red: {
    bg: "bg-[color-mix(in_srgb,var(--ks-danger,#ef4444)_10%,transparent)]",
    text: "text-[var(--ks-danger-fg,#f87171)]",
    border: "border-[color-mix(in_srgb,var(--ks-danger,#ef4444)_30%,transparent)]",
  },
  blue: {
    bg: "bg-[color-mix(in_srgb,var(--ks-info,#38bdf8)_10%,transparent)]",
    text: "text-[var(--ks-info-fg,#7dd3fc)]",
    border: "border-[color-mix(in_srgb,var(--ks-info,#38bdf8)_30%,transparent)]",
  },
  amber: {
    bg: "bg-[color-mix(in_srgb,var(--ks-accent,#fbbf24)_10%,transparent)]",
    text: "text-[var(--ks-accent-selected-fg,#fbbf24)]",
    border: "border-[color-mix(in_srgb,var(--ks-accent,#fbbf24)_30%,transparent)]",
  },
};

const CATEGORY_FORM: Record<
  string,
  {
    label: string;
    hint: string;
    descPlaceholder: string;
    accountLabel: string;
    accountHint: string;
    showSecondAccount: boolean;
    secondAccountLabel?: string;
    payeeLabel?: string;
    payeePlaceholder?: string;
    showPayee: boolean;
  }
> = {
  expense: {
    label: "Expense",
    hint: "Money going out -- paying for supplies, bills, services",
    descPlaceholder: 'What did you pay for? e.g. "Office supplies"',
    accountLabel: "Paid from",
    accountHint: "Which account was used to pay?",
    showSecondAccount: false,
    payeeLabel: "Paid to",
    payeePlaceholder: 'Store or vendor name, e.g. "Jollibee Magsaysay"',
    showPayee: true,
  },
  sale: {
    label: "Income",
    hint: "Money coming in -- payment received from a customer, client, or other source",
    descPlaceholder: 'What came in? e.g. "Day pass - Walk-in"',
    accountLabel: "Received in",
    accountHint: "Where did the payment go?",
    showSecondAccount: false,
    payeeLabel: "Received from",
    payeePlaceholder: "Customer name (optional)",
    showPayee: true,
  },
  business: {
    label: "Transfer",
    hint: "Moving money between your own accounts",
    descPlaceholder: 'Why? e.g. "Replenish petty cash from bank"',
    accountLabel: "From account",
    accountHint: "",
    showSecondAccount: true,
    secondAccountLabel: "To account",
    showPayee: false,
  },
  payable: {
    label: "Payable",
    hint: "Recurring or scheduled payment -- subscription, utility, rent, loan, tax",
    descPlaceholder: 'What is it? e.g. "Office rent -- May"',
    accountLabel: "Funding account",
    accountHint: "Which account will be debited when this is paid?",
    showSecondAccount: false,
    payeeLabel: "Payable to",
    payeePlaceholder: 'Vendor or biller name, e.g. "MERALCO"',
    showPayee: true,
  },
};

export type TransactionFormField =
  | "amount"
  | "transferFee"
  | "dateTime"
  | "backdateReason"
  | "description"
  | "sourceAccount"
  | "destAccount"
  | "tin";

const FIELD_VALIDATION_ORDER: readonly TransactionFormField[] = [
  "amount",
  "transferFee",
  "dateTime",
  "backdateReason",
  "description",
  "sourceAccount",
  "destAccount",
  "tin",
];

export interface TransactionFormProps {
  error: string;
  fieldErrors?: Partial<Record<TransactionFormField, string>>;
  onClearFieldError?: (field: TransactionFormField) => void;
  /** Monotonic counter incremented on failed submit to scroll and focus the first invalid field. */
  validationAttempt?: number;
  saving: boolean;
  category: string;
  setCategory: (v: string) => void;
  subcategory: string;
  setSubcategory: (v: string) => void;
  sourceAccount: string;
  setSourceAccount: (v: string) => void;
  destAccount: string;
  setDestAccount: (v: string) => void;
  amount: string;
  setAmount: (v: string) => void;
  description: string;
  setDescription: (v: string) => void;
  notes: string;
  setNotes: (v: string) => void;
  date: string;
  setDate: (v: string) => void;
  /** Wall-clock time of day for the transaction, `HH:MM` or `HH:MM:SS`.
   *  Supplying `setTime` switches the date field to a single native
   *  date-and-time input; leave both out to keep the date-only picker. */
  time?: string;
  setTime?: (v: string) => void;
  isPrivate: boolean;
  setIsPrivate: (v: boolean) => void;
  sharedWith: string[];
  setSharedWith: (v: string[]) => void;
  sharedRoleCodes: string[];
  setSharedRoleCodes: (v: string[]) => void;
  backdateReason: string;
  setBackdateReason: (v: string) => void;
  payee: string;
  setPayee: (v: string) => void;
  payeeId: number | null;
  setPayeeId: (v: number | null) => void;
  /** Opt in to tax-ID capture for the picked payee by supplying `setPayeeTin`.
   *  The form shows the saved TIN/address, or inputs when they are missing, and
   *  reports typed values here; the host decides when and how to save them. */
  payeeTin?: string;
  setPayeeTin?: (v: string) => void;
  payeeAddress?: string;
  setPayeeAddress?: (v: string) => void;
  refNumber: string;
  setRefNumber: (v: string) => void;
  taxType: string;
  setTaxType: (v: string) => void;
  hasEwt: boolean;
  setHasEwt: (v: boolean) => void;
  ewtRate: string;
  setEwtRate: (v: string) => void;
  /** Saved VAT/EWT breakdown for edit mode so opening edit never silently
   *  recalculates tax numbers from a net bank amount. */
  savedTaxSnapshot?: TaxSnapshot | null;
  payableKind: string;
  setPayableKind: (v: string) => void;
  dueDate: string;
  setDueDate: (v: string) => void;
  chequeNumber: string;
  setChequeNumber: (v: string) => void;
  pdcStatus: string;
  setPdcStatus: (v: string) => void;
  transferFeeEnabled: boolean;
  setTransferFeeEnabled: (v: boolean) => void;
  transferFeeAmount: string;
  setTransferFeeAmount: (v: string) => void;
  allowTransferFee: boolean;
  // Editing a legacy payable row keeps the payable pane; create flows opt out
  // via allowPayable={false} now that payables live in the Payables module.
  allowPayable?: boolean;
  pendingFiles: PendingFile[];
  setPendingFiles: (v: PendingFile[]) => void;
  existingAttachments?: TransactionAttachment[];
  /** Authed route for a private saved file; without it the tile draws `s3_link`. */
  existingAttachmentRawHref?: SavedAttachmentRawHref;
  onDeleteExistingAttachment?: (attachmentId: number) => Promise<void> | void;
  accounts: TransactionAccount[];
  orgMembers: TransactionOrgMember[];
  shareableRoles: TransactionShareableRole[];
  isAdmin: boolean;
  canShare: boolean;
  isBackdated: boolean;
  saleItems: SalesLine[];
  setSaleItems: (v: SalesLine[]) => void;
  saleClient: ClientOption | null;
  setSaleClient: (v: ClientOption | null) => void;
  saleVoucher: VoucherOption | null;
  setSaleVoucher: (v: VoucherOption | null) => void;
  saleManualDiscount: string;
  setSaleManualDiscount: (v: string) => void;
  onSubmit: () => void;
  submitLabel: string;
  onCancel?: () => void;
  /** Hides the Type picker and the advanced-fields toggle/section entirely.
   *  For a caller that locks `category` to one value and never needs
   *  EWT/sharing (e.g. a "record my own expense" surface). */
  simpleMode?: boolean;
  layout?: "default" | "compact";
  /** Optional slot rendered in place of the account picker when accounts are disabled. */
  accountsFallback?: () => JSX.Element;
  /** Optional slot rendered in place of the counterparty picker when that module is disabled. */
  payeeFallback?: () => JSX.Element;
}

function supportsTransferFee(category: string): boolean {
  return category === "business" || category === "expense";
}

export default function TransactionForm(props: TransactionFormProps) {
  injectCSS(
    "ksui-transaction-form-compact",
    `.ks-transaction-compact{display:flex;flex-direction:column;min-height:0;height:100%;font-family:var(--ks-font-body,"Inter", system-ui, sans-serif)}
.ks-transaction-compact form{display:flex!important;flex:1 1 auto!important;flex-direction:column!important;min-height:0!important;overflow:hidden!important}
.ks-transaction-compact-type-switcher{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.375rem;margin:0 1.25rem .25rem;padding:.375rem;border-radius:.75rem;background:color-mix(in srgb,var(--ks-fg,#ffffff) 5%,transparent)}
.ks-transaction-compact-type-switcher>button{min-height:2.25rem;border:0;border-radius:.5rem;padding:.5rem .25rem}
.ks-transaction-compact-type-switcher>button.ks-transaction-type-active{background:color-mix(in srgb,var(--ks-primary,#c9a961) 16%,transparent);color:var(--ks-accent-selected-fg,#c9a961)}
.ks-transaction-compact-type-switcher>button.ks-transaction-type-sale.ks-transaction-type-active{background:color-mix(in srgb,var(--ks-success,#10b981) 16%,transparent);color:var(--ks-success-fg,#34d399)}
.ks-transaction-compact-type-switcher>button.ks-transaction-type-expense.ks-transaction-type-active{background:color-mix(in srgb,var(--ks-danger,#ef4444) 16%,transparent);color:var(--ks-danger-fg,#f87171)}
.ks-transaction-compact-type-switcher>button.ks-transaction-type-business.ks-transaction-type-active{background:color-mix(in srgb,var(--ks-info,#38bdf8) 16%,transparent);color:var(--ks-info,#38bdf8)}
.ks-transaction-compact-body{display:flex!important;flex:1 1 auto!important;flex-direction:column!important;width:100%!important;min-height:0!important;overflow-x:hidden!important;overflow-y:auto!important;padding:1rem 1.25rem 1.5rem!important;gap:1rem}
.ks-transaction-compact-body>div{width:100%!important;flex:0 0 auto!important}
.ks-transaction-compact-footer{flex:0 0 auto!important}
.ks-transaction-compact-body>.ks-transaction-compact-amount{order:2;padding:0;background:transparent}
.ks-transaction-compact-body>.ks-transaction-compact-description{order:3}
.ks-transaction-compact-body>.ks-transaction-compact-date{order:4;padding:.75rem;border:1px solid color-mix(in srgb,var(--ks-border,rgba(39,39,42,0.5)) 70%,transparent);border-radius:.75rem;background:color-mix(in srgb,var(--ks-overlay,rgba(0,0,0,0.7)) 78%,transparent)}
.ks-transaction-compact-body>.ks-transaction-compact-account{order:5}
.ks-transaction-compact-body>.ks-transaction-compact-details-toggle{order:6;display:flex;align-items:center;gap:.75rem;width:100%;padding:.25rem 0;color:var(--ks-fg-subtle,#71717a)}
.ks-transaction-compact-body>button:before,.ks-transaction-compact-body>button:after{content:"";height:1px;flex:1;background:color-mix(in srgb,var(--ks-fg,#ffffff) 8%,transparent)}
.ks-transaction-compact-body>div:has(input[data-testid="transactions-form-amount"])>label,.ks-transaction-compact-body>div:has(input[data-testid="transactions-form-description"])>label{display:none}
.ks-transaction-compact-body input,.ks-transaction-compact-body select,.ks-transaction-compact-body textarea{border-radius:.625rem}
.ks-transaction-compact-body input[data-testid="transactions-form-amount"]{height:4rem;font-family:var(--ks-font-mono,ui-monospace,"SF Mono","Cascadia Code",Menlo,Consolas,monospace);font-size:3.25rem;line-height:1;text-align:center}
.ks-transaction-compact-body input[data-testid="transactions-form-description"]{background:transparent;border-color:var(--ks-border)}
.ks-transaction-compact-body>div:has(button[aria-label="Today"])>label{font-size:10px;display:flex;align-items:center;gap:.5rem;color:color-mix(in srgb,var(--ks-fg,#ffffff) 35%,transparent);text-transform:uppercase;letter-spacing:.12em}
.ks-transaction-compact-body>div:has(button[aria-label="Today"])>label:before{content:"◷";font-size:15px;color:var(--ks-fg-muted,#a1a1aa)}
.ks-transaction-compact-body [role="radiogroup"]{display:flex;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}
.ks-transaction-compact-body [role="radiogroup"]::-webkit-scrollbar{display:none}
.ks-transaction-compact-body [role="radio"]{min-width:8rem}
.ks-transaction-compact:not(.ks-transaction-compact-details) .ks-transaction-compact-body>div:has([data-testid="form-payee-picker-trigger"]),.ks-transaction-compact:not(.ks-transaction-compact-details) .ks-transaction-compact-body>div:has([data-testid="subcategory-select"]),.ks-transaction-compact:not(.ks-transaction-compact-details) .ks-transaction-compact-body>div:has(textarea),.ks-transaction-compact:not(.ks-transaction-compact-details) .ks-transaction-compact-body>div:has([data-testid="mention-textarea"]),.ks-transaction-compact:not(.ks-transaction-compact-details) .ks-transaction-compact-body>div:has(button[aria-label="Add attachment"]){display:none}
.ks-transaction-compact-footer>div:last-child>button{min-height:2.75rem}
`,
  );
  const compact = () => props.layout === "compact";
  const withTime = () => typeof props.setTime === "function";
  // datetime-local wants exactly YYYY-MM-DDTHH:MM; a missing date reads as empty.
  const dateTimeValue = () =>
    props.date ? `${props.date}T${(props.time || "00:00").slice(0, 5)}` : "";
  const catConfig = () =>
    CATEGORY_FORM[props.category] || CATEGORY_FORM.expense;
  const errorIdPrefix = createUniqueId();
  const fieldError = (field: TransactionFormField) =>
    props.fieldErrors?.[field] || undefined;
  const fieldErrorId = (field: TransactionFormField) =>
    `${errorIdPrefix}-${field}-error`;
  const describedBy = (field: TransactionFormField) =>
    fieldError(field) ? fieldErrorId(field) : undefined;
  const fieldRefs: Partial<Record<TransactionFormField, HTMLElement | undefined>> = {};
  const setFieldRef =
    (field: TransactionFormField) => (el: HTMLElement | undefined) => {
      fieldRefs[field] = el;
    };
  let lastValidationAttempt = 0;
  createEffect(() => {
    const attempt = props.validationAttempt ?? 0;
    if (attempt <= 0 || attempt === lastValidationAttempt) return;
    lastValidationAttempt = attempt;
    const errs = props.fieldErrors;
    if (!errs) return;
    const first = FIELD_VALIDATION_ORDER.find((f) => Boolean(errs[f]));
    if (!first) return;
    const el = fieldRefs[first];
    if (!el) return;
    if (typeof el.scrollIntoView === "function") {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    const focusTarget =
      el.getAttribute("role") === "radiogroup"
        ? el.querySelector<HTMLElement>('[role="radio"][tabindex="0"]') ??
          el.querySelector<HTMLElement>('[role="radio"]') ??
          el
        : el.tabIndex >= 0 || el.matches("input, select, textarea, button")
          ? el
          : el.querySelector<HTMLElement>("button, input, select, textarea");
    focusTarget?.focus?.();
  });
  const [dragging, setDragging] = createSignal(false);
  const [cameraOpen, setCameraOpen] = createSignal(false);
  const [viewMode, setViewMode] = createSignal<"default" | "advanced">(
    "default"
  );
  const [selectedPayee, setSelectedPayee] = createSignal<PayeeOption | null>(
    null
  );
  createEffect(() => {
    const name = props.payee;
    const id = props.payeeId;
    const sel = selectedPayee();
    if (id != null && name && !sel) {
      setSelectedPayee({ id, name, kind: "vendor" });
    } else if (sel && sel.name !== name) {
      setSelectedPayee(null);
    } else if (!name && sel) {
      setSelectedPayee(null);
    }
  });
  // A payee picked from search already carries its tax ID; one restored from a
  // saved row does not, so load it before deciding what to show.
  createEffect(() => {
    const sel = selectedPayee();
    if (props.payeeFallback || !props.setPayeeTin || !sel || sel.tin !== undefined) return;
    const id = sel.id;
    untrack(() => loadPayee(id))
      .then((rec) => {
        const cur = selectedPayee();
        if (!rec || !cur || cur.id !== id) return;
        setSelectedPayee({ ...cur, tin: rec.tin ?? null, address: rec.address ?? null });
      })
      .catch(() => {});
  });
  const taxPayee = () =>
    props.setPayeeTin && props.category !== "sale" && catConfig().showPayee
      ? selectedPayee()
      : null;
  const savedTin = () => !!taxPayee()?.tin?.trim();
  const savedAddress = () => !!taxPayee()?.address?.trim();
  const tinKnown = () => taxPayee()?.tin !== undefined;
  let dragCounter = 0;
  let formFileInput: HTMLInputElement | undefined;

  const subcategoryAppliesTo = (): "income" | "expense" | null => {
    if (props.category === "sale") return "income";
    if (props.category === "expense" || props.category === "payable")
      return "expense";
    return null;
  };
  const [subcategoryOptions, setSubcategoryOptions] = createSignal<
    { id: number; name: string }[] | undefined
  >(undefined);
  const subcategoryCache = new Map<
    "income" | "expense",
    { id: number; name: string }[]
  >();
  let subcategoryRequestId = 0;
  createEffect(() => {
    const appliesTo = subcategoryAppliesTo();
    const requestId = ++subcategoryRequestId;
    if (!appliesTo) {
      setSubcategoryOptions(undefined);
      return;
    }
    const cached = subcategoryCache.get(appliesTo);
    if (cached) {
      setSubcategoryOptions(cached);
      return;
    }
    setSubcategoryOptions(undefined);
    void untrack(() => fetch(`/api/transactions/subcategories?applies_to=${appliesTo}`, { credentials: "include" }))
      .then(async (res) => {
        if (!res.ok) return [] as { id: number; name: string }[];
        const data = (await res.json()) as {
          subcategories: { id: number; name: string }[];
        };
        return data.subcategories;
      })
      .catch(() => [] as { id: number; name: string }[])
      .then((options) => {
        subcategoryCache.set(appliesTo, options);
        if (requestId === subcategoryRequestId) setSubcategoryOptions(options);
      });
  });

  const amountId = createUniqueId();
  const transferFeeId = createUniqueId();
  const dateTimeId = createUniqueId();
  const backdateReasonId = createUniqueId();
  const descriptionId = createUniqueId();
  const refNumberId = createUniqueId();
  const refNumberTransferId = createUniqueId();
  const tinId = createUniqueId();
  const payeeAddressId = createUniqueId();

  // True once the async resource has resolved at least once. Gates the
  // SearchableSelect mount so the loading-state placeholder shows while the
  // per-tenant options are still in flight.
  const subcategoryOptionsReady = () => subcategoryOptions() !== undefined;
  const categoryOptions = () => {
    if (props.category === "payable") return ["sale", "expense", "business", "payable"];
    const base = ["sale", "expense", "business"];
    return props.allowPayable === false ? base : [...base, "payable"];
  };

  createEffect(() => {
    if (!supportsTransferFee(props.category) && props.transferFeeEnabled) {
      props.setTransferFeeEnabled(false);
      props.setTransferFeeAmount("");
    }
  });

  function addFiles(files: File[]) {
    const existing = new Set(
      props.pendingFiles.map(
        (pf) => `${pf.file.name}::${pf.file.size}::${pf.file.lastModified}`
      )
    );
    const deduped = files.filter(
      (f) => !existing.has(`${f.name}::${f.size}::${f.lastModified}`)
    );
    if (deduped.length === 0) return;
    const newPending = deduped.map(createPendingFile);
    props.setPendingFiles([...props.pendingFiles, ...newPending]);
  }

  function handleDragEnter(e: DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    dragCounter++;
    if (e.dataTransfer?.types.includes("Files")) setDragging(true);
  }
  function handleDragLeave(e: DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    dragCounter--;
    if (dragCounter === 0) setDragging(false);
  }
  function handleDragOver(e: DragEvent) {
    e.preventDefault();
    e.stopPropagation();
  }
  function handleDrop(e: DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    dragCounter = 0;
    setDragging(false);
    if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
      addFiles(Array.from(e.dataTransfer.files));
    }
  }
  function handlePaste(e: ClipboardEvent) {
    const items = e.clipboardData?.items;
    if (!items) return;
    const files: File[] = [];
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.kind === "file") {
        const file = item.getAsFile();
        if (file) files.push(file);
      }
    }
    if (files.length > 0) {
      e.preventDefault();
      e.stopPropagation();
      addFiles(files);
    }
  }

  return (
    <div
      class="relative flex flex-col flex-1 min-h-0"
      classList={{ "ks-transaction-compact": compact(), "ks-transaction-compact-details": compact() && viewMode() === "advanced" }}
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      onPaste={handlePaste}
    >
      <Show when={dragging()}>
        <div class="absolute inset-0 z-30 border-2 border-dashed border-[color-mix(in_srgb,var(--ks-accent,#fbbf24)_60%,transparent)] bg-[color-mix(in_srgb,var(--ks-warning,#f59e0b)_10%,transparent)] backdrop-blur-sm flex flex-col items-center justify-center pointer-events-none">
          <Upload size={32} class="text-[var(--ks-accent,#fbbf24)] mb-2" />
          <span class="text-sm text-[var(--ks-accent,#fbbf24)] font-medium">
            Drop files to attach
          </span>
          <span class="text-[10px] text-[color-mix(in_srgb,var(--ks-accent,#fbbf24)_60%,transparent)] mt-1">Images or PDFs</span>
        </div>
      </Show>

      <Show when={!props.simpleMode}>
        <div class="ks-transaction-compact-type-switcher" role="tablist" aria-label="Transaction type">
          <For each={categoryOptions()}>
            {(cat) => (
              <Button
                type="button"
                role="tab"
                aria-selected={props.category === cat}
                data-testid={`transactions-form-category-${cat}`}
                intent="secondary"
                variant="ghost"
                size="sm"
                noGlow
                noRipple
                noScanline
                class={`ks-transaction-type-button ks-transaction-type-${cat}`}
                classList={{ "ks-transaction-type-active": props.category === cat }}
                onClick={() => {
                  props.setCategory(cat);
                  props.setSourceAccount("");
                  props.setDestAccount("");
                  if (!supportsTransferFee(cat)) {
                    props.setTransferFeeEnabled(false);
                    props.setTransferFeeAmount("");
                  }
                }}
              >
                {CATEGORY_FORM[cat].label}
              </Button>
            )}
          </For>
        </div>
      </Show>
      <Show when={cameraOpen()}>
        <CameraCapture
          onCapture={(file) => {
            addFiles([file]);
            setCameraOpen(false);
          }}
          onClose={() => setCameraOpen(false)}
        />
      </Show>

      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          props.onSubmit();
        }}
        class="flex flex-col flex-1 min-h-0"
      >
        <div class="flex-1 overflow-x-hidden overflow-y-auto px-5 sm:px-6 py-5 space-y-4"
          classList={{ "ks-transaction-compact-body": compact() }}>
          <Show when={props.error}>
            <div
              class="rounded-lg border border-[color-mix(in_srgb,var(--ks-danger,#ef4444)_30%,transparent)] bg-[color-mix(in_srgb,var(--ks-danger,#ef4444)_10%,transparent)] px-3 py-2 text-sm text-[var(--ks-danger-fg,#f87171)]"
              data-testid="transactions-form-error"
            >
              {props.error}
            </div>
          </Show>

          <Show when={props.category === "sale"}>
            <SalesBodyEditor
              items={props.saleItems}
              setItems={props.setSaleItems}
              client={props.saleClient}
              setClient={props.setSaleClient}
              voucher={props.saleVoucher}
              setVoucher={props.setSaleVoucher}
              manualDiscount={props.saleManualDiscount}
              setManualDiscount={props.setSaleManualDiscount}
            />
          </Show>

          <Show
            when={!(props.category === "sale" && props.saleItems.length > 0)}
          >
            <div class={compact() ? "ks-transaction-compact-amount" : undefined}>
            <FormField
              id={amountId}
              label={compact() ? "" : "Amount *"}
              hint={
                !compact() &&
                (props.category === "expense" || props.category === "payable")
                  ? "Enter the receipt total before EWT"
                  : undefined
              }
              error={fieldError("amount")}
              errorId={describedBy("amount")}
            >
              <div
                class="flex items-stretch gap-2 px-4 py-3 border bg-[color-mix(in_srgb,var(--ks-overlay-surface,#18181b)_60%,transparent)] border-[color-mix(in_srgb,var(--ks-border,rgba(39,39,42,0.5))_60%,transparent)] ks-hud-clip-button focus-within:border-[color-mix(in_srgb,var(--ks-focus-ring,#c9a961)_50%,transparent)] transition-colors"
                classList={{
                  "!border-[var(--ks-danger,#ef4444)] focus-within:!border-[var(--ks-danger,#ef4444)]":
                    !!fieldError("amount"),
                }}
              >
                <span class="self-center text-3xl font-bold text-[var(--ks-fg-subtle,#71717a)] tabular-nums">
                  ₱
                </span>
                <input
                  id={amountId}
                  ref={setFieldRef("amount")}
                  type="number"
                  step="0.01"
                  min="0.01"
                  data-testid="transactions-form-amount"
                  aria-label={compact() ? "Amount" : undefined}
                  aria-invalid={fieldError("amount") ? "true" : undefined}
                  aria-describedby={describedBy("amount")}
                  value={props.amount}
                  onInput={(e) => {
                    props.setAmount(e.currentTarget.value);
                    props.onClearFieldError?.("amount");
                  }}
                  class="min-w-0 flex-1 bg-transparent text-2xl sm:text-3xl font-bold tabular-nums text-[var(--ks-fg,#ffffff)] placeholder-[var(--ks-input-border,#3f3f46)] focus:outline-none"
                  placeholder="0.00"
                  required
                />
                <Show
                  when={supportsTransferFee(props.category) && props.allowTransferFee}
                >
                  <TransferFeeChip
                    enabled={props.transferFeeEnabled}
                    onToggle={() => {
                      const next = !props.transferFeeEnabled;
                      props.setTransferFeeEnabled(next);
                      if (!next) props.setTransferFeeAmount("");
                    }}
                  />
                </Show>
              </div>
            </FormField>
            </div>
            <Show
              when={
                supportsTransferFee(props.category) &&
                props.allowTransferFee &&
                props.transferFeeEnabled
              }
            >
              <div
                class="animate-[fin-slide-fade-down_0.28s_ease-out]"
                data-testid="transactions-form-transfer-fee-field"
              >
                <FormField
                  id={transferFeeId}
                  label="Transfer fee *"
                  error={fieldError("transferFee")}
                  errorId={describedBy("transferFee")}
                >
                  <div
                    class="flex items-center gap-2 px-3 py-2 border bg-[var(--ks-overlay-surface,#18181b)] border-[color-mix(in_srgb,var(--ks-info,#38bdf8)_30%,transparent)] ks-hud-clip-button focus-within:border-[color-mix(in_srgb,var(--ks-info,#38bdf8)_60%,transparent)] transition-colors"
                    classList={{
                      "!border-[var(--ks-danger,#ef4444)] focus-within:!border-[var(--ks-danger,#ef4444)]":
                        !!fieldError("transferFee"),
                    }}
                  >
                    <span class="text-lg font-bold text-[var(--ks-fg-subtle,#71717a)] tabular-nums">
                      ₱
                    </span>
                    <input
                      id={transferFeeId}
                      ref={setFieldRef("transferFee")}
                      type="number"
                      step="0.01"
                      min="0.01"
                      data-testid="transactions-form-transfer-fee-amount"
                      aria-invalid={fieldError("transferFee") ? "true" : undefined}
                      aria-describedby={describedBy("transferFee")}
                      value={props.transferFeeAmount}
                      onInput={(e) => {
                        props.setTransferFeeAmount(e.currentTarget.value);
                        props.onClearFieldError?.("transferFee");
                      }}
                      class="min-w-0 flex-1 bg-transparent text-lg font-semibold tabular-nums text-[var(--ks-fg,#ffffff)] placeholder-[var(--ks-input-border,#3f3f46)] focus:outline-none"
                      placeholder="0.00"
                    />
                  </div>
                  <Show when={!fieldError("transferFee")}>
                    <p class="mt-1 text-[10px] text-[var(--ks-fg-subtle,#71717a)]">
                      Saved as a separate expense from the source account.
                    </p>
                  </Show>
                </FormField>
              </div>
            </Show>
          </Show>

          <div class={compact() ? "ks-transaction-compact-date" : undefined}>
          <FormField
            id={withTime() ? dateTimeId : undefined}
            label={
              withTime()
                ? compact()
                  ? "TRANSACTION DATE & TIME"
                  : "Date & time *"
                : compact()
                ? "TRANSACTION DATE"
                : "Date *"
            }
            error={fieldError("dateTime")}
            errorId={describedBy("dateTime")}
          >
            <Show
              when={withTime()}
              fallback={
                <div
                  ref={setFieldRef("dateTime")}
                  aria-invalid={fieldError("dateTime") ? "true" : undefined}
                  aria-describedby={describedBy("dateTime")}
                  classList={{
                    "rounded-lg border border-[var(--ks-danger,#ef4444)]":
                      !!fieldError("dateTime"),
                  }}
                >
                  <DatePicker
                    value={props.date}
                    onChange={(d: string | null) => {
                      if (!d) return;
                      props.setDate(d);
                      props.onClearFieldError?.("dateTime");
                    }}
                    disabled={!props.isAdmin}
                  />
                </div>
              }
            >
              <input
                id={dateTimeId}
                ref={setFieldRef("dateTime")}
                type="datetime-local"
                data-testid="transactions-form-datetime"
                aria-label="Transaction date and time"
                aria-invalid={fieldError("dateTime") ? "true" : undefined}
                aria-describedby={describedBy("dateTime")}
                value={dateTimeValue()}
                disabled={!props.isAdmin}
                required
                onInput={(e) => {
                  props.onClearFieldError?.("dateTime");
                  const v = e.currentTarget.value;
                  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v)) return;
                  props.setDate(v.slice(0, 10));
                  props.setTime?.(v.slice(11, 16));
                }}
                class="w-full bg-[color-mix(in_srgb,var(--ks-overlay-surface,#18181b)_60%,transparent)] border border-[color-mix(in_srgb,var(--ks-border,rgba(39,39,42,0.5))_60%,transparent)] px-3 py-3 text-sm text-[var(--ks-fg,#ffffff)] ks-hud-clip-button focus:outline-none focus:border-[color-mix(in_srgb,var(--ks-focus-ring,#c9a961)_50%,transparent)] disabled:opacity-60"
                classList={{
                  "!border-[var(--ks-danger,#ef4444)] focus:!border-[var(--ks-danger,#ef4444)]":
                    !!fieldError("dateTime"),
                }}
              />
            </Show>
            <Show when={!props.isAdmin}>
              <p class="text-[10px] text-[var(--ks-fg-subtle,#71717a)] mt-0.5">
                {withTime()
                  ? "Only admins can change the date and time"
                  : "Only admins can change the date"}
              </p>
            </Show>
          </FormField>
          </div>

          <Show when={props.isBackdated}>
            <div class="rounded-lg border border-[color-mix(in_srgb,var(--ks-warning,#f59e0b)_20%,transparent)] bg-[color-mix(in_srgb,var(--ks-warning,#f59e0b)_5%,transparent)] px-3 py-2">
              <FormField
                id={backdateReasonId}
                label="Backdate Reason *"
                error={fieldError("backdateReason")}
                errorId={describedBy("backdateReason")}
              >
                <input
                  id={backdateReasonId}
                  ref={setFieldRef("backdateReason")}
                  type="text"
                  data-testid="transactions-form-backdate-reason"
                  aria-invalid={fieldError("backdateReason") ? "true" : undefined}
                  aria-describedby={describedBy("backdateReason")}
                  value={props.backdateReason}
                  onInput={(e) => {
                    props.setBackdateReason(e.currentTarget.value);
                    props.onClearFieldError?.("backdateReason");
                  }}
                  class="w-full rounded-lg border border-[color-mix(in_srgb,var(--ks-warning,#f59e0b)_30%,transparent)] bg-[var(--ks-border,rgba(39,39,42,0.5))] px-3 py-2 text-sm text-[var(--ks-fg,#ffffff)] focus:border-[color-mix(in_srgb,var(--ks-focus-ring,#c9a961)_50%,transparent)] focus:outline-none"
                  classList={{
                    "!border-[var(--ks-danger,#ef4444)] focus:!border-[var(--ks-danger,#ef4444)]":
                      !!fieldError("backdateReason"),
                  }}
                  placeholder="Why are you backdating this transaction?"
                  required
                />
              </FormField>
            </div>
          </Show>

          <div class={compact() ? "ks-transaction-compact-description" : undefined}>
          <FormField
            id={descriptionId}
            label={compact() ? "" : "Description *"}
            error={fieldError("description")}
            errorId={describedBy("description")}
          >
            <input
              id={descriptionId}
              ref={setFieldRef("description")}
              type="text"
              data-testid="transactions-form-description"
              aria-label={compact() ? "Description" : undefined}
              aria-invalid={fieldError("description") ? "true" : undefined}
              aria-describedby={describedBy("description")}
              value={props.description}
              onInput={(e) => {
                props.setDescription(e.currentTarget.value);
                props.onClearFieldError?.("description");
              }}
              class="w-full bg-[color-mix(in_srgb,var(--ks-overlay-surface,#18181b)_60%,transparent)] border border-[color-mix(in_srgb,var(--ks-border,rgba(39,39,42,0.5))_60%,transparent)] px-3 py-3 text-sm text-[var(--ks-fg,#ffffff)] ks-hud-clip-button focus:outline-none focus:border-[color-mix(in_srgb,var(--ks-focus-ring,#c9a961)_50%,transparent)]"
              classList={{
                "!border-[var(--ks-danger,#ef4444)] focus:!border-[var(--ks-danger,#ef4444)]":
                  !!fieldError("description"),
              }}
              placeholder={catConfig().descPlaceholder}
              required
            />
          </FormField>
          </div>

          <Show when={catConfig().showPayee}>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Show
                when={!props.payeeFallback}
                fallback={props.payeeFallback?.()}
              >
                <FormField label={catConfig().payeeLabel!}>
                  <ComboBox<PayeeOption>
                    testIdPrefix="form-payee-picker"
                    selected={selectedPayee()}
                    selectedName={props.payee}
                    search={(q) =>
                      searchPayees(
                        q,
                        props.category === "sale" ? "customer" : "vendor"
                      )
                    }
                    onCreate={(name) =>
                      createPayee(
                        name,
                        props.category === "sale" ? "customer" : "vendor"
                      )
                    }
                    idOf={(p) => p.id}
                    labelOf={(p) => p.name}
                    secondaryOf={payeeSecondary}
                    icon={Store}
                    noun="payee"
                    placeholder={catConfig().payeePlaceholder!}
                    onChange={(p) =>
                      // One batch so the sync effect never sees the new name with the old id.
                      batch(() => {
                        setSelectedPayee(p);
                        props.setPayee(p ? p.name : "");
                        props.setPayeeId(p ? p.id : null);
                        props.setPayeeTin?.("");
                        props.setPayeeAddress?.("");
                      })
                    }
                  />
                </FormField>
              </Show>
              <FormField id={refNumberId} label={props.category === "sale" ? "Invoice ID" : "Receipt / Ref #"}>
                <input
                  id={refNumberId}
                  type="text"
                  value={props.refNumber}
                  onInput={(e) => props.setRefNumber(e.currentTarget.value)}
                  class="w-full bg-[color-mix(in_srgb,var(--ks-overlay-surface,#18181b)_60%,transparent)] border border-[color-mix(in_srgb,var(--ks-border,rgba(39,39,42,0.5))_60%,transparent)] px-3 py-3 text-sm text-[var(--ks-fg,#ffffff)] ks-hud-clip-button focus:outline-none focus:border-[color-mix(in_srgb,var(--ks-focus-ring,#c9a961)_50%,transparent)]"
                  placeholder={props.category === "sale" ? "Auto-assigned; enter to override" : "OR#, SI#, or ref number"}
                />
                <Show when={props.category === "sale"}>
                  <p class="mt-1 text-[10px] text-[var(--ks-fg-subtle,#71717a)]">
                    Leave blank for automatic numbering. Backdated sales can use a custom ID.
                  </p>
                </Show>
              </FormField>
            </div>
            <Show when={taxPayee() && tinKnown()}>
              <div class="space-y-2" data-testid="form-payee-tax-id">
                <Show when={savedTin()}>
                  <p
                    data-testid="form-payee-tin-readonly"
                    class="text-xs text-[var(--ks-fg-subtle,#71717a)]"
                  >
                    TIN {taxPayee()!.tin}
                    {savedAddress() ? ` · ${taxPayee()!.address}` : ""}
                  </p>
                </Show>
                <div class="grid grid-cols-2 gap-4">
                  <Show when={!savedTin()}>
                    <FormField
                      id={tinId}
                      label="TIN (optional)"
                      error={fieldError("tin")}
                      errorId={describedBy("tin")}
                    >
                      <input
                        id={tinId}
                        ref={setFieldRef("tin")}
                        type="text"
                        inputmode="numeric"
                        data-testid="form-payee-tin-input"
                        aria-invalid={fieldError("tin") ? "true" : undefined}
                        aria-describedby={describedBy("tin")}
                        value={props.payeeTin ?? ""}
                        onInput={(e) => {
                          props.setPayeeTin!(e.currentTarget.value);
                          props.onClearFieldError?.("tin");
                        }}
                        class="w-full bg-[color-mix(in_srgb,var(--ks-overlay-surface,#18181b)_60%,transparent)] border border-[color-mix(in_srgb,var(--ks-border,rgba(39,39,42,0.5))_60%,transparent)] px-3 py-3 text-sm text-[var(--ks-fg,#ffffff)] ks-hud-clip-button focus:outline-none focus:border-[color-mix(in_srgb,var(--ks-focus-ring,#c9a961)_50%,transparent)]"
                        classList={{
                          "!border-[var(--ks-danger,#ef4444)] focus:!border-[var(--ks-danger,#ef4444)]":
                            !!fieldError("tin"),
                        }}
                        placeholder="000-000-000-00000"
                      />
                      <Show when={!fieldError("tin") && !isValidTin(props.payeeTin ?? "")}>
                        <p
                          data-testid="form-payee-tin-error"
                          class="mt-1 text-[10px] text-[var(--ks-danger-fg,#f87171)]"
                        >
                          A TIN has 9 digits, plus a 3 or 5 digit branch code.
                        </p>
                      </Show>
                    </FormField>
                  </Show>
                  <Show when={!savedAddress() && props.setPayeeAddress}>
                    <FormField id={payeeAddressId} label="Address (optional)">
                      <input
                        id={payeeAddressId}
                        type="text"
                        data-testid="form-payee-address-input"
                        value={props.payeeAddress ?? ""}
                        onInput={(e) => props.setPayeeAddress!(e.currentTarget.value)}
                        class="w-full bg-[color-mix(in_srgb,var(--ks-overlay-surface,#18181b)_60%,transparent)] border border-[color-mix(in_srgb,var(--ks-border,rgba(39,39,42,0.5))_60%,transparent)] px-3 py-3 text-sm text-[var(--ks-fg,#ffffff)] ks-hud-clip-button focus:outline-none focus:border-[color-mix(in_srgb,var(--ks-focus-ring,#c9a961)_50%,transparent)]"
                        placeholder="Printed on the invoice"
                      />
                    </FormField>
                  </Show>
                </div>
                <Show when={props.hasEwt && !savedTin() && !(props.payeeTin ?? "").trim()}>
                  <p
                    data-testid="form-payee-tin-ewt-warning"
                    class="text-[11px] text-[var(--ks-warning,#f59e0b)]"
                  >
                    Withholding needs the payee's TIN for the 2307 certificate. You can save without it.
                  </p>
                </Show>
              </div>
            </Show>
          </Show>
          <Show when={!catConfig().showPayee}>
            <FormField id={refNumberTransferId} label="Reference #">
              <input
                id={refNumberTransferId}
                type="text"
                value={props.refNumber}
                onInput={(e) => props.setRefNumber(e.currentTarget.value)}
                class="w-full bg-[color-mix(in_srgb,var(--ks-overlay-surface,#18181b)_60%,transparent)] border border-[color-mix(in_srgb,var(--ks-border,rgba(39,39,42,0.5))_60%,transparent)] px-3 py-3 text-sm text-[var(--ks-fg,#ffffff)] ks-hud-clip-button focus:outline-none focus:border-[color-mix(in_srgb,var(--ks-focus-ring,#c9a961)_50%,transparent)]"
                placeholder="Reference number (optional)"
              />
            </FormField>
          </Show>

          <Show when={subcategoryAppliesTo() !== null}>
            <FormField label="Category">
              <SearchableSelect
                triggerTestId="subcategory-select"
                wrapperClass="relative w-full"
                value={props.subcategory}
                loading={!subcategoryOptionsReady()}
                options={(() => {
                  const list = (subcategoryOptions() || []).map((opt) => ({
                    value: opt.name,
                    label: opt.name,
                  }));
                  list.unshift({ value: "", label: "Uncategorised" });
                  if (
                    props.subcategory &&
                    !list.some((o) => o.value === props.subcategory)
                  ) {
                    list.push({
                      value: props.subcategory,
                      label: props.subcategory,
                    });
                  }
                  return list;
                })()}
                onChange={(opt) =>
                  props.setSubcategory(opt ? String(opt.value) : "")
                }
                placeholder="Uncategorised"
                searchPlaceholder="Search categories…"
                triggerClass="w-full bg-[color-mix(in_srgb,var(--ks-overlay-surface,#18181b)_60%,transparent)] border border-[color-mix(in_srgb,var(--ks-border,rgba(39,39,42,0.5))_60%,transparent)] px-3 py-3 text-sm text-[var(--ks-fg,#ffffff)] ks-hud-clip-button cursor-pointer focus:outline-none focus:border-[color-mix(in_srgb,var(--ks-focus-ring,#c9a961)_50%,transparent)] flex items-center justify-between gap-2"
                triggerLabelClass="truncate text-left flex-1 min-w-0"
              />
              <p class="text-[10px] text-[var(--ks-fg-subtle,#71717a)] mt-0.5">
                Optional. Used for tax-prep classification.
              </p>
            </FormField>
          </Show>

          <Show when={props.category === "payable"}>
            <TransactionPayableFields
              payableKind={props.payableKind}
              setPayableKind={props.setPayableKind}
              dueDate={props.dueDate}
              setDueDate={props.setDueDate}
              chequeNumber={props.chequeNumber}
              setChequeNumber={props.setChequeNumber}
              pdcStatus={props.pdcStatus}
              setPdcStatus={props.setPdcStatus}
            />
          </Show>

          <div class={compact() ? "ks-transaction-compact-account" : undefined}>
          <TransactionAccountFields
            category={props.category}
            accounts={props.accounts}
            accountLabel={catConfig().accountLabel}
            accountHint={catConfig().accountHint}
            showSecondAccount={catConfig().showSecondAccount}
            secondAccountLabel={catConfig().secondAccountLabel}
            sourceAccount={props.sourceAccount}
            setSourceAccount={props.setSourceAccount}
            destAccount={props.destAccount}
            setDestAccount={props.setDestAccount}
            amount={props.amount}
            transferFeeAmount={props.transferFeeAmount}
            transferFeeEnabled={props.transferFeeEnabled}
            allowTransferFee={props.allowTransferFee}
            accountsFallback={props.accountsFallback}
            sourceError={fieldError("sourceAccount")}
            sourceErrorId={describedBy("sourceAccount")}
            destError={fieldError("destAccount")}
            destErrorId={describedBy("destAccount")}
            onClearSourceError={() => props.onClearFieldError?.("sourceAccount")}
            onClearDestError={() => props.onClearFieldError?.("destAccount")}
            sourceRef={setFieldRef("sourceAccount")}
            destRef={setFieldRef("destAccount")}
          />
          </div>

          <FormField label="Notes">
            <MentionTextarea
              value={props.notes}
              setValue={props.setNotes}
              class="w-full bg-[color-mix(in_srgb,var(--ks-overlay-surface,#18181b)_60%,transparent)] border border-[color-mix(in_srgb,var(--ks-border,rgba(39,39,42,0.5))_60%,transparent)] px-3 py-2 text-sm text-[var(--ks-fg,#ffffff)] ks-hud-clip-button focus:outline-none focus:border-[color-mix(in_srgb,var(--ks-focus-ring,#c9a961)_50%,transparent)] resize-none"
              rows={2}
              placeholder="Optional notes... (type @ to mention a client)"
              ariaLabel="Notes"
            />
          </FormField>

          <div>
            <div class="flex items-center gap-1 mb-2 text-xs text-[var(--ks-fg-subtle,#71717a)]">
              <Paperclip size={12} /> Attachments
              <Show
                when={
                  (props.existingAttachments?.length ?? 0) +
                    props.pendingFiles.length >
                  0
                }
              >
                <span class="text-[var(--ks-fg-subtle,#71717a)]">
                  (
                  {(props.existingAttachments?.length ?? 0) +
                    props.pendingFiles.length}
                  )
                </span>
              </Show>
            </div>

            <div class="flex gap-2 overflow-x-auto pt-3 pr-3 pb-2 items-start">
              <TransactionSavedAttachments
                attachments={props.existingAttachments}
                rawHref={props.existingAttachmentRawHref}
                onDelete={props.onDeleteExistingAttachment}
              />
              <For each={props.pendingFiles}>
                {(pf) => (
                  <div class="relative group shrink-0">
                    <Show
                      when={pf.previewUrl}
                      fallback={
                        <div class="flex w-24 h-24 flex-col items-center justify-center gap-1 rounded-lg border border-[var(--ks-input-border,#3f3f46)] bg-[var(--ks-border,rgba(39,39,42,0.5))] px-2 text-xs text-[var(--ks-fg-muted,#a1a1aa)]">
                          <FileIcon size={20} />
                          <span class="truncate max-w-full text-[10px]">
                            {pf.file.name}
                          </span>
                        </div>
                      }
                    >
                      <div class="block rounded-lg border border-[var(--ks-input-border,#3f3f46)] overflow-hidden">
                        <img
                          src={pf.previewUrl!}
                          alt={pf.file.name}
                          class="w-24 h-24 object-cover"
                        />
                      </div>
                    </Show>
                    <button
                      type="button"
                      onClick={() => {
                        revokePendingFile(pf);
                        props.setPendingFiles(
                          props.pendingFiles.filter((f) => f.id !== pf.id)
                        );
                      }}
                      class="absolute -top-2 -right-2 flex w-7 h-7 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--ks-danger,#ef4444)_90%,transparent)] border border-[color-mix(in_srgb,var(--ks-danger-fg,#f87171)_60%,transparent)] text-[var(--ks-on-danger,#ffffff)] cursor-pointer hover:bg-[var(--ks-danger,#ef4444)] active:bg-[var(--ks-danger,#ef4444)] shadow-lg"
                      aria-label={`Remove ${pf.file.name}`}
                    >
                      <X size={12} />
                    </button>
                  </div>
                )}
              </For>
              <AddAttachmentTile
                uploading={false}
                onPickFile={() => formFileInput?.click()}
                onPickCamera={() => setCameraOpen(true)}
              />
            </div>

            <input
              ref={formFileInput}
              type="file"
              accept="image/*,application/pdf"
              multiple
              class="hidden"
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  const newFiles = Array.from(e.target.files).map(
                    createPendingFile
                  );
                  props.setPendingFiles([...props.pendingFiles, ...newFiles]);
                  e.target.value = "";
                }
              }}
            />

            <Show when={props.pendingFiles.length === 0}>
              <p class="text-[10px] text-[var(--ks-fg-subtle,#71717a)] mt-1">
                Drop files here or paste from clipboard.
              </p>
            </Show>
          </div>

          <Show when={!props.simpleMode}>
            <div class="flex justify-center pt-2" classList={{ "ks-transaction-compact-details-toggle": compact() }}>
              <button
                type="button"
                onClick={() =>
                  setViewMode(viewMode() === "default" ? "advanced" : "default")
                }
                class="text-xs text-[var(--ks-fg-subtle,#71717a)] hover:text-[var(--ks-accent,#fbbf24)] px-3 py-1.5 transition-colors cursor-pointer"
              >
                {compact() ? (viewMode() === "default" ? "More details" : "Less details") : (viewMode() === "default" ? "Show advanced fields" : "Hide advanced fields")}
              </button>
            </div>

            <Show when={viewMode() === "advanced"}>
              <FormAdvancedSection
                amount={props.amount}
                category={props.category}
                taxType={props.taxType}
                setTaxType={props.setTaxType}
                hasEwt={props.hasEwt}
                setHasEwt={props.setHasEwt}
                ewtRate={props.ewtRate}
                setEwtRate={props.setEwtRate}
                savedTaxSnapshot={props.savedTaxSnapshot}
                isPrivate={props.isPrivate}
                setIsPrivate={props.setIsPrivate}
                sharedWith={props.sharedWith}
                setSharedWith={props.setSharedWith}
                sharedRoleCodes={props.sharedRoleCodes}
                setSharedRoleCodes={props.setSharedRoleCodes}
                orgMembers={props.orgMembers}
                shareableRoles={props.shareableRoles}
                canShare={props.canShare}
              />
            </Show>
          </Show>
        </div>

        <div class="px-5 sm:px-6 py-4 border-t border-[color-mix(in_srgb,var(--ks-border,rgba(39,39,42,0.5))_60%,transparent)] bg-[var(--ks-overlay-surface,#18181b)] flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 shrink-0"
          classList={{ "ks-transaction-compact-footer": compact() }}>
          <div class="text-xs text-[var(--ks-fg-subtle,#71717a)]">
            <span class="text-[var(--ks-fg-subtle,#71717a)]">Will record as </span>
            <span
              class="font-bold"
              classList={{
                "text-[var(--ks-success-fg,#34d399)]": props.category === "sale",
                "text-[var(--ks-danger-fg,#f87171)]": props.category === "expense",
                "text-[var(--ks-accent,#fbbf24)]": props.category === "payable",
                "text-[var(--ks-info,#38bdf8)]": props.category === "business",
              }}
            >
              {(CATEGORY_FORM[props.category] || CATEGORY_FORM.expense).label}
            </span>
          </div>
          <div class="flex justify-end gap-3">
            <Show when={props.onCancel}>
              <Button
                type="button"
                intent="secondary"
                variant="ghost"
                onClick={props.onCancel}
                disabled={props.saving}
              >
                Cancel
              </Button>
            </Show>
            <Button
              intent="primary"
              variant="clip1"
              type="submit"
              disabled={props.saving}
              data-testid="transactions-form-submit"
            >
              {props.saving ? "Saving..." : props.submitLabel}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}
