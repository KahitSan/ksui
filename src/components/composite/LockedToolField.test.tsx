import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { checkPattern } from "../../test/check-pattern";
import LockedToolField from "./LockedToolField";
import TransactionForm, { type TransactionFormProps } from "./TransactionForm";

function baseTransactionProps(
  overrides: Partial<TransactionFormProps> = {}
): TransactionFormProps {
  return {
    error: "",
    saving: false,
    category: "expense",
    setCategory: vi.fn(),
    subcategory: "",
    setSubcategory: vi.fn(),
    sourceAccount: "",
    setSourceAccount: vi.fn(),
    destAccount: "",
    setDestAccount: vi.fn(),
    amount: "100",
    setAmount: vi.fn(),
    description: "Supplies",
    setDescription: vi.fn(),
    notes: "",
    setNotes: vi.fn(),
    date: "2026-04-10",
    setDate: vi.fn(),
    time: "09:30",
    setTime: vi.fn(),
    isPrivate: false,
    setIsPrivate: vi.fn(),
    sharedWith: [],
    setSharedWith: vi.fn(),
    sharedRoleCodes: [],
    setSharedRoleCodes: vi.fn(),
    backdateReason: "",
    setBackdateReason: vi.fn(),
    payee: "",
    setPayee: vi.fn(),
    payeeId: null,
    setPayeeId: vi.fn(),
    refNumber: "",
    setRefNumber: vi.fn(),
    taxType: "vat_inclusive",
    setTaxType: vi.fn(),
    hasEwt: false,
    setHasEwt: vi.fn(),
    ewtRate: "1",
    setEwtRate: vi.fn(),
    payableKind: "subscription",
    setPayableKind: vi.fn(),
    dueDate: "",
    setDueDate: vi.fn(),
    chequeNumber: "",
    setChequeNumber: vi.fn(),
    pdcStatus: "issued",
    setPdcStatus: vi.fn(),
    transferFeeEnabled: false,
    setTransferFeeEnabled: vi.fn(),
    transferFeeAmount: "",
    setTransferFeeAmount: vi.fn(),
    allowTransferFee: true,
    pendingFiles: [],
    setPendingFiles: vi.fn(),
    accounts: [],
    orgMembers: [],
    shareableRoles: [],
    isAdmin: true,
    canShare: false,
    isBackdated: false,
    saleItems: [],
    setSaleItems: vi.fn(),
    saleClient: null,
    setSaleClient: vi.fn(),
    saleVoucher: null,
    setSaleVoucher: vi.fn(),
    saleManualDiscount: "",
    setSaleManualDiscount: vi.fn(),
    onSubmit: vi.fn(),
    submitLabel: "Save",
    ...overrides,
  };
}

describe("LockedToolField", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("opens a WAI-ARIA dialog with admin enable action and invokes onEnable", async () => {
    const onEnable = vi.fn().mockResolvedValue(undefined);
    render(() => (
      <LockedToolField
        label="Source"
        toolName="Ledger Accounts"
        benefit="Track live balances across your cash and bank accounts."
        highlights={["See live balances", "Match every receipt"]}
        preview={() => <div data-testid="mini-preview">Preview card</div>}
        canEnable={true}
        enableLabel="Turn on Accounts"
        onEnable={onEnable}
        testId="locked-accounts"
      />
    ));

    const trigger = screen.getByTestId("locked-accounts-trigger");
    expect(trigger.getAttribute("data-state")).toBe("closed");
    expect(trigger.querySelector("button")).toBeNull();

    fireEvent.click(trigger);

    const dialog = document.body.querySelector("dialog");
    expect(dialog).not.toBeNull();
    await checkPattern(dialog!, "dialog");

    expect(screen.getByTestId("locked-accounts-dialog-body").className).toContain(
      "ksui-locked-tool__dialog-body"
    );
    expect(screen.getByTestId("mini-preview")).toBeTruthy();
    expect(screen.queryByTestId("locked-accounts-non-admin-hint")).toBeNull();

    const enableBtn = screen.getByTestId("locked-accounts-enable");
    expect(enableBtn.textContent).toContain("Turn on Accounts");
    fireEvent.click(enableBtn);

    await waitFor(() => expect(onEnable).toHaveBeenCalledOnce());
    await waitFor(() => expect(document.body.querySelector("dialog")).toBeNull());
  });

  it("shows calm non-admin guidance and hides enable button when canEnable is false", () => {
    const onEnable = vi.fn();
    render(() => (
      <LockedToolField
        toolName="Vendors"
        benefit="Group spending by vendor or person."
        canEnable={false}
        onEnable={onEnable}
        nonAdminHint="Ask an administrator to turn on Vendors."
        testId="locked-vendors"
      />
    ));

    fireEvent.click(screen.getByTestId("locked-vendors-trigger"));

    const hint = screen.getByTestId("locked-vendors-non-admin-hint");
    expect(hint.getAttribute("data-tone")).toBe("warning");
    expect(hint.textContent).toContain("Ask an administrator to turn on Vendors.");
    expect(hint.querySelector("svg")).not.toBeNull();
    expect(screen.queryByTestId("locked-vendors-enable")).toBeNull();
  });

  it("hides persistently via storageKey and never prompts again after remount", () => {
    const onDismiss = vi.fn();
    const key = "ksui.test.locked.accounts";

    const first = render(() => (
      <LockedToolField
        label="Source"
        toolName="Accounts"
        benefit="Track live balances."
        storageKey={key}
        onDismiss={onDismiss}
        testId="locked-accounts"
      />
    ));

    fireEvent.click(screen.getByTestId("locked-accounts-dismiss"));
    expect(onDismiss).toHaveBeenCalledOnce();
    expect(screen.queryByTestId("locked-accounts")).toBeNull();
    expect(window.localStorage.getItem(key)).toBe("1");

    first.unmount();

    render(() => (
      <LockedToolField
        label="Source"
        toolName="Accounts"
        benefit="Track live balances."
        storageKey={key}
        testId="locked-accounts"
      />
    ));
    expect(screen.queryByTestId("locked-accounts")).toBeNull();
  });

  it("surfaces errors from onEnable without closing the dialog", async () => {
    const onEnable = vi.fn().mockRejectedValue(new Error("Enable failed"));
    render(() => (
      <LockedToolField
        toolName="Accounts"
        benefit="Track live balances."
        canEnable={true}
        onEnable={onEnable}
        testId="locked-accounts"
      />
    ));

    fireEvent.click(screen.getByTestId("locked-accounts-trigger"));
    fireEvent.click(screen.getByTestId("locked-accounts-enable"));

    await waitFor(() =>
      expect(screen.getByTestId("locked-accounts-dialog-body").textContent).toContain(
        "Enable failed"
      )
    );
    expect(document.body.querySelector("dialog")).not.toBeNull();
  });
});

describe("TransactionForm fallback slots", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("renders accountsFallback and payeeFallback without calling /api/payees", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ subcategories: [] }), { status: 200 })
    );

    render(() => (
      <TransactionForm
        {...baseTransactionProps({
          payeeId: 42,
          payee: "Acme",
          setPayeeTin: vi.fn(),
          accountsFallback: () => <div data-testid="custom-accounts-slot">Locked accounts</div>,
          payeeFallback: () => <div data-testid="custom-payee-slot">Locked counterparty</div>,
        })}
      />
    ));

    expect(screen.getByTestId("custom-accounts-slot")).toBeTruthy();
    expect(screen.getByTestId("custom-payee-slot")).toBeTruthy();
    expect(screen.queryByTestId("form-payee-picker-trigger")).toBeNull();
    expect(
      screen.queryByPlaceholderText("Account ID (financial-accounts module unavailable)")
    ).toBeNull();

    const calledUrls = fetchSpy.mock.calls.map(([url]) => String(url));
    expect(calledUrls.some((url) => url.includes("/api/payees"))).toBe(false);
  });
});
