import { afterEach, describe, expect, it, vi } from "vitest";
import { render, waitFor } from "@solidjs/testing-library";
import TransactionForm, { type TransactionFormProps } from "./TransactionForm";

function baseProps(overrides: Partial<TransactionFormProps> = {}): TransactionFormProps {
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
    amount: "",
    setAmount: noop,
    description: "",
    setDescription: noop,
    notes: "",
    setNotes: noop,
    date: "2026-09-10",
    setDate: noop,
    time: "10:00",
    setTime: noop,
    isPrivate: false,
    setIsPrivate: noop,
    sharedWith: [],
    setSharedWith: noop,
    sharedRoleCodes: [],
    setSharedRoleCodes: noop,
    backdateReason: "",
    setBackdateReason: noop,
    payee: "Acme Hardware",
    setPayee: noop,
    payeeId: 7,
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
    allowTransferFee: false,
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

function assertLabelPairsWithInput(container: HTMLElement, input: HTMLInputElement) {
  const id = input.getAttribute("id");
  expect(id, `input ${input.dataset.testid ?? input.placeholder} should have an id`).toBeTruthy();
  const label = Array.from(container.querySelectorAll("label")).find(
    (el) => el.getAttribute("for") === id,
  ) ?? null;
  expect(label, `label[for="${id}"] should exist`).not.toBeNull();
  expect(label!.textContent?.trim().length).toBeGreaterThan(0);
}

describe("TransactionForm accessible input labels", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("pairs explicit label for/id attributes on expense, backdate, TIN, and address inputs", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (String(url).includes("/api/payees/")) {
          return new Response(JSON.stringify({ id: 7, name: "Acme Hardware", tin: "", address: "" }), {
            status: 200,
          });
        }
        return new Response(JSON.stringify({ subcategories: [] }), { status: 200 });
      }),
    );

    const { container } = render(() => (
      <TransactionForm
        {...baseProps({
          isBackdated: true,
          payeeTin: "",
          setPayeeTin: vi.fn(),
          payeeAddress: "",
          setPayeeAddress: vi.fn(),
        })}
      />
    ));

    const amount = container.querySelector('[data-testid="transactions-form-amount"]') as HTMLInputElement;
    const dateTime = container.querySelector('[data-testid="transactions-form-datetime"]') as HTMLInputElement;
    const backdate = container.querySelector('[data-testid="transactions-form-backdate-reason"]') as HTMLInputElement;
    const description = container.querySelector('[data-testid="transactions-form-description"]') as HTMLInputElement;
    const refInput = container.querySelector('input[placeholder="OR#, SI#, or ref number"]') as HTMLInputElement;

    for (const el of [amount, dateTime, backdate, description, refInput]) {
      assertLabelPairsWithInput(container, el);
    }

    await waitFor(() => {
      const tin = container.querySelector('[data-testid="form-payee-tin-input"]') as HTMLInputElement | null;
      const addr = container.querySelector('[data-testid="form-payee-address-input"]') as HTMLInputElement | null;
      expect(tin).not.toBeNull();
      expect(addr).not.toBeNull();
      assertLabelPairsWithInput(container, tin!);
      assertLabelPairsWithInput(container, addr!);
    });
  });

  it("pairs explicit label for/id attributes on transfer fee and transfer reference inputs", () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ subcategories: [] }), { status: 200 })),
    );

    const { container } = render(() => (
      <TransactionForm
        {...baseProps({
          category: "business",
          allowTransferFee: true,
          transferFeeEnabled: true,
          payee: "",
          payeeId: null,
        })}
      />
    ));

    const transferFee = container.querySelector(
      '[data-testid="transactions-form-transfer-fee-amount"]',
    ) as HTMLInputElement;
    const refTransfer = container.querySelector(
      'input[placeholder="Reference number (optional)"]',
    ) as HTMLInputElement;

    assertLabelPairsWithInput(container, transferFee);
    assertLabelPairsWithInput(container, refTransfer);
  });

  it("provides aria-label fallbacks for amount and description in compact mode", () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ subcategories: [] }), { status: 200 })),
    );

    const { container } = render(() => <TransactionForm {...baseProps({ layout: "compact" })} />);

    const amount = container.querySelector('[data-testid="transactions-form-amount"]') as HTMLInputElement;
    const description = container.querySelector('[data-testid="transactions-form-description"]') as HTMLInputElement;

    expect(amount.getAttribute("aria-label")).toBe("Amount");
    expect(description.getAttribute("aria-label")).toBe("Description");
  });
});
