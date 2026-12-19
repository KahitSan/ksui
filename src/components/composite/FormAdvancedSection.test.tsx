import { createSignal } from "solid-js";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render } from "@solidjs/testing-library";
import FormAdvancedSection, {
  computeTaxBreakdown,
  type FormAdvancedSectionProps,
} from "./FormAdvancedSection";
import TransactionForm, { type TransactionFormProps } from "./TransactionForm";

function baseAdvancedProps(
  overrides: Partial<FormAdvancedSectionProps> = {}
): FormAdvancedSectionProps {
  const noop = vi.fn();
  return {
    amount: "67200",
    category: "expense",
    taxType: "vat_inclusive",
    setTaxType: noop,
    hasEwt: true,
    setHasEwt: noop,
    ewtRate: "5",
    setEwtRate: noop,
    isPrivate: false,
    setIsPrivate: noop,
    sharedWith: [],
    setSharedWith: noop,
    sharedRoleCodes: [],
    setSharedRoleCodes: noop,
    orgMembers: [],
    shareableRoles: [],
    canShare: true,
    ...overrides,
  };
}

function baseFormProps(
  overrides: Partial<TransactionFormProps> = {}
): TransactionFormProps {
  const noop = vi.fn();
  return {
    error: "",
    saving: false,
    category: "expense",
    setCategory: noop,
    subcategory: "",
    setSubcategory: noop,
    sourceAccount: "",
    setSourceAccount: noop,
    destAccount: "",
    setDestAccount: noop,
    amount: "67200",
    setAmount: noop,
    description: "",
    setDescription: noop,
    notes: "",
    setNotes: noop,
    date: "2026-10-15",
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
    hasEwt: true,
    setHasEwt: noop,
    ewtRate: "5",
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
    allowTransferFee: false,
    pendingFiles: [],
    setPendingFiles: noop,
    accounts: [],
    orgMembers: [],
    shareableRoles: [],
    isAdmin: true,
    canShare: true,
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
    submitLabel: "Record Expense",
    ...overrides,
  };
}

describe("computeTaxBreakdown", () => {
  it("computes BIR EWT on the VAT-exclusive base for vat_inclusive 12% + 5%", () => {
    expect(computeTaxBreakdown(67200, "vat_inclusive", true, 5)).toEqual({
      base: 60000,
      vat: 7200,
      invoiceTotal: 67200,
      ewt: 3000,
      netCash: 64200,
    });
  });

  it("computes the same breakdown for vat_exclusive 12% + 5% on base 60000", () => {
    expect(computeTaxBreakdown(60000, "vat_exclusive", true, 5)).toEqual({
      base: 60000,
      vat: 7200,
      invoiceTotal: 67200,
      ewt: 3000,
      netCash: 64200,
    });
  });

  it("computes EWT directly on base when vat_exempt or non_vat", () => {
    expect(computeTaxBreakdown(10000, "vat_exempt", true, 2)).toEqual({
      base: 10000,
      vat: 0,
      invoiceTotal: 10000,
      ewt: 200,
      netCash: 9800,
    });
    expect(computeTaxBreakdown(10000, "non_vat", true, 1)).toEqual({
      base: 10000,
      vat: 0,
      invoiceTotal: 10000,
      ewt: 100,
      netCash: 9900,
    });
  });
});

describe("FormAdvancedSection", () => {
  it("renders 60,000 / 7,200 / 67,200 / 3,000 / 64,200 for vat_inclusive 12% + 5% EWT", () => {
    const { getByTestId, queryByText } = render(() => (
      <FormAdvancedSection {...baseAdvancedProps()} />
    ));
    expect(getByTestId("tax-breakdown-base").textContent).toContain("Base amount (before VAT)");
    expect(getByTestId("tax-breakdown-base").textContent).toContain("60,000.00");
    expect(getByTestId("tax-breakdown-vat").textContent).toContain("7,200.00");
    expect(getByTestId("tax-breakdown-total").textContent).toContain("67,200.00");
    expect(getByTestId("tax-breakdown-ewt").textContent).toContain("3,000.00");
    expect(getByTestId("tax-breakdown-ewt").textContent).not.toContain("3,360.00");
    expect(getByTestId("tax-breakdown-net").textContent).toContain("64,200.00");
    expect(queryByText("VATtable Sales")).toBeNull();
  });

  it("uses VATable sales label for income (sale) entries", () => {
    const { getByTestId } = render(() => (
      <FormAdvancedSection {...baseAdvancedProps({ category: "sale", hasEwt: false })} />
    ));
    expect(getByTestId("tax-breakdown-base").textContent).toContain("VATable sales");
  });

  it("preserves saved tax snapshot in edit mode until the user changes an input", () => {
    const { getByTestId } = render(() => {
      const [amount, setAmount] = createSignal("64200.00");
      const [ewtRate, setEwtRate] = createSignal("5");
      return (
        <div>
          <button
            type="button"
            data-testid="simulate-amount-edit"
            onClick={() => setAmount("67200")}
          >
            edit
          </button>
          <FormAdvancedSection
            {...baseAdvancedProps({
              amount: amount(),
              ewtRate: ewtRate(),
              setEwtRate,
              savedTaxSnapshot: {
                subtotal: 60000,
                taxAmount: 7200,
                ewtAmount: 3000,
                netAmount: 64200,
              },
            })}
          />
        </div>
      );
    });

    // Saved snapshot stays intact and is not corrupted to 57,321.43 / 6,878.57 / 3,210.00.
    expect(getByTestId("tax-breakdown-base").textContent).toContain("60,000.00");
    expect(getByTestId("tax-breakdown-vat").textContent).toContain("7,200.00");
    expect(getByTestId("tax-breakdown-total").textContent).toContain("67,200.00");
    expect(getByTestId("tax-breakdown-ewt").textContent).toContain("3,000.00");
    expect(getByTestId("tax-breakdown-net").textContent).toContain("64,200.00");

    // Once user clicks a quick-pick chip, live calculation resumes immediately.
    fireEvent.click(getByTestId("ewt-quick-rate-2"));
    expect(getByTestId("tax-breakdown-base").textContent).toContain("57,321.43");
    expect(getByTestId("tax-breakdown-ewt").textContent).toContain("1,146.43");

    // Changing amount also drives live recomputation.
    fireEvent.click(getByTestId("simulate-amount-edit"));
    expect(getByTestId("tax-breakdown-base").textContent).toContain("60,000.00");
    expect(getByTestId("tax-breakdown-ewt").textContent).toContain("1,200.00");
    expect(getByTestId("tax-breakdown-net").textContent).toContain("66,000.00");
  });

  it("updates ewt rate and recomputes immediately when clicking quick-pick chips", () => {
    const { getByTestId } = render(() => {
      const [ewtRate, setEwtRate] = createSignal("1");
      return (
        <FormAdvancedSection
          {...baseAdvancedProps({
            amount: "67200",
            ewtRate: ewtRate(),
            setEwtRate,
          })}
        />
      );
    });

    expect(getByTestId("tax-breakdown-ewt").textContent).toContain("600.00");
    fireEvent.click(getByTestId("ewt-quick-rate-2"));
    expect(getByTestId("tax-breakdown-ewt").textContent).toContain("1,200.00");
    fireEvent.click(getByTestId("ewt-quick-rate-5"));
    expect(getByTestId("tax-breakdown-ewt").textContent).toContain("3,000.00");
    expect(getByTestId("tax-breakdown-net").textContent).toContain("64,200.00");
    fireEvent.click(getByTestId("ewt-quick-rate-10"));
    expect(getByTestId("tax-breakdown-ewt").textContent).toContain("6,000.00");
    fireEvent.click(getByTestId("ewt-quick-rate-15"));
    expect(getByTestId("tax-breakdown-ewt").textContent).toContain("9,000.00");
  });

  it("renders info tooltip buttons and flattens the redundant Advanced eyebrow wrapper", () => {
    const { getByLabelText, queryByText } = render(() => (
      <FormAdvancedSection {...baseAdvancedProps()} />
    ));
    expect(getByLabelText("Tax type help")).toBeTruthy();
    expect(getByLabelText("Expanded Withholding Tax help")).toBeTruthy();
    expect(getByLabelText("Private transaction help")).toBeTruthy();
    expect(queryByText("Hidden from others unless shared")).toBeNull();
    expect(queryByText("Advanced")).toBeNull();
  });
});

describe("TransactionForm VAT/EWT UX", () => {
  it("shows amount helper and Cancel button with type=button when onCancel is provided", () => {
    const onCancel = vi.fn();
    const { getByText, getByRole } = render(() => (
      <TransactionForm {...baseFormProps({ onCancel })} />
    ));
    expect(getByText("Enter the receipt total before EWT")).toBeTruthy();
    const cancelBtn = getByRole("button", { name: "Cancel" }) as HTMLButtonElement;
    expect(cancelBtn.type).toBe("button");
    fireEvent.click(cancelBtn);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
