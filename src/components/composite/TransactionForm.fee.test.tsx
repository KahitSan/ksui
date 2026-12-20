import { createSignal } from "solid-js";
import { describe, expect, it, vi } from "vitest";
import { render, fireEvent } from "@solidjs/testing-library";
import TransactionForm, { type TransactionFormProps } from "./TransactionForm";

function baseProps(overrides: Partial<TransactionFormProps> = {}): TransactionFormProps {
  const noop = vi.fn();
  return {
    error: "",
    saving: false,
    category: "business",
    setCategory: noop,
    subcategory: "",
    setSubcategory: noop,
    sourceAccount: "",
    setSourceAccount: noop,
    destAccount: "",
    setDestAccount: noop,
    amount: "100",
    setAmount: noop,
    description: "",
    setDescription: noop,
    notes: "",
    setNotes: noop,
    date: "2026-09-10",
    setDate: noop,
    isPrivate: false,
    setIsPrivate: noop,
    sharedWith: [],
    setSharedWith: noop,
    sharedRoleCodes: [],
    setSharedRoleCodes: noop,
    backdateReason: "",
    setBackdateReason: noop,
    payee: "",
    setPayee: noop,
    payeeId: null,
    setPayeeId: noop,
    refNumber: "",
    setRefNumber: noop,
    taxType: "vat_inclusive",
    setTaxType: noop,
    hasEwt: false,
    setHasEwt: noop,
    ewtRate: "",
    setEwtRate: noop,
    payableKind: "",
    setPayableKind: noop,
    dueDate: "",
    setDueDate: noop,
    chequeNumber: "",
    setChequeNumber: noop,
    pdcStatus: "",
    setPdcStatus: noop,
    transferFeeEnabled: false,
    setTransferFeeEnabled: noop,
    transferFeeAmount: "",
    setTransferFeeAmount: noop,
    allowTransferFee: true,
    pendingFiles: [],
    setPendingFiles: noop,
    accounts: [],
    orgMembers: [],
    shareableRoles: [],
    isAdmin: true,
    canShare: false,
    isBackdated: false,
    saleItems: [],
    setSaleItems: noop,
    saleClient: null,
    setSaleClient: noop,
    saleVoucher: null,
    setSaleVoucher: noop,
    saleManualDiscount: "",
    setSaleManualDiscount: noop,
    onSubmit: noop,
    submitLabel: "Save",
    ...overrides,
  };
}

function renderStateful(initialCategory: string, overrides: Partial<TransactionFormProps> = {}) {
  const [category, setCategory] = createSignal(initialCategory);
  const [transferFeeEnabled, setTransferFeeEnabled] = createSignal(false);
  const [transferFeeAmount, setTransferFeeAmount] = createSignal("");
  const onSubmit = vi.fn();

  const view = render(() => (
    <TransactionForm
      {...baseProps({
        ...overrides,
        onSubmit,
      })}
      category={category()}
      setCategory={setCategory}
      transferFeeEnabled={transferFeeEnabled()}
      setTransferFeeEnabled={setTransferFeeEnabled}
      transferFeeAmount={transferFeeAmount()}
      setTransferFeeAmount={setTransferFeeAmount}
    />
  ));

  return {
    ...view,
    category,
    setCategory,
    transferFeeEnabled,
    transferFeeAmount,
    onSubmit,
  };
}

describe("TransactionForm fee toggle and input", () => {
  it.each(["business", "expense"])("renders, toggles, enters fee, and submits for %s", (cat) => {
    const view = renderStateful(cat);

    const toggle = view.getByTestId("transactions-form-transfer-fee-toggle");
    expect(toggle.getAttribute("aria-pressed")).toBe("false");
    expect(view.queryByTestId("transactions-form-transfer-fee-field")).toBeNull();

    fireEvent.click(toggle);
    expect(view.transferFeeEnabled()).toBe(true);
    expect(toggle.getAttribute("aria-pressed")).toBe("true");
    expect(view.getByTestId("transactions-form-transfer-fee-field")).toBeTruthy();

    const feeInput = view.getByTestId("transactions-form-transfer-fee-amount") as HTMLInputElement;
    fireEvent.input(feeInput, { target: { value: "25.50" } });
    expect(view.transferFeeAmount()).toBe("25.50");

    fireEvent.submit(view.container.querySelector("form")!);
    expect(view.onSubmit).toHaveBeenCalledTimes(1);
    expect(view.transferFeeEnabled()).toBe(true);
    expect(view.transferFeeAmount()).toBe("25.50");
  });

  it("hides fee toggle and input when allowTransferFee is false", () => {
    const view = renderStateful("expense", { allowTransferFee: false });
    expect(view.queryByTestId("transactions-form-transfer-fee-toggle")).toBeNull();
    expect(view.queryByTestId("transactions-form-transfer-fee-field")).toBeNull();
  });

  it.each(["sale", "payable"])("hides fee toggle and input for %s", (cat) => {
    const view = renderStateful(cat);
    expect(view.queryByTestId("transactions-form-transfer-fee-toggle")).toBeNull();
    expect(view.queryByTestId("transactions-form-transfer-fee-field")).toBeNull();
  });

  it("resets fee state when switching from expense to sale", () => {
    const view = renderStateful("expense");
    fireEvent.click(view.getByTestId("transactions-form-transfer-fee-toggle"));
    fireEvent.input(view.getByTestId("transactions-form-transfer-fee-amount"), {
      target: { value: "15" },
    });

    fireEvent.click(view.getByTestId("transactions-form-category-sale"));
    expect(view.transferFeeEnabled()).toBe(false);
    expect(view.transferFeeAmount()).toBe("");
    expect(view.queryByTestId("transactions-form-transfer-fee-toggle")).toBeNull();
  });

  it("preserves fee state when switching between expense and business", () => {
    const view = renderStateful("expense");
    fireEvent.click(view.getByTestId("transactions-form-transfer-fee-toggle"));
    fireEvent.input(view.getByTestId("transactions-form-transfer-fee-amount"), {
      target: { value: "12.00" },
    });

    fireEvent.click(view.getByTestId("transactions-form-category-business"));
    expect(view.transferFeeEnabled()).toBe(true);
    expect(view.transferFeeAmount()).toBe("12.00");
    expect(view.getByTestId("transactions-form-transfer-fee-field")).toBeTruthy();
  });
});
