import { createSignal } from "solid-js";
import { describe, expect, it, vi } from "vitest";
import { render, fireEvent } from "@solidjs/testing-library";
import TransactionForm, {
  type TransactionFormField,
  type TransactionFormProps,
} from "./TransactionForm";

function baseProps(
  overrides: Partial<TransactionFormProps> = {},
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
    amount: "",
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

describe("TransactionForm inline field validation", () => {
  it("sets noValidate on the form element", () => {
    const view = render(() => <TransactionForm {...baseProps()} />);
    const form = view.container.querySelector("form");
    expect(form).not.toBeNull();
    expect(form!.hasAttribute("novalidate")).toBe(true);
  });

  it("highlights invalid fields, links aria-describedby to inline alerts, and omits top banner", () => {
    const view = render(() => (
      <TransactionForm
        {...baseProps({
          fieldErrors: {
            amount: "Amount must be greater than 0",
            description: "Description is required",
          },
        })}
      />
    ));

    expect(view.queryByTestId("transactions-form-error")).toBeNull();

    const amountInput = view.getByTestId("transactions-form-amount");
    const amountErrorId = amountInput.getAttribute("aria-describedby");
    expect(amountInput.getAttribute("aria-invalid")).toBe("true");
    expect(amountErrorId).toBeTruthy();
    const amountAlert = document.getElementById(amountErrorId!);
    expect(amountAlert?.getAttribute("role")).toBe("alert");
    expect(amountAlert?.textContent).toBe("Amount must be greater than 0");
    expect(amountInput.parentElement?.className).toContain("--ks-danger");

    const descInput = view.getByTestId("transactions-form-description");
    const descErrorId = descInput.getAttribute("aria-describedby");
    expect(descInput.getAttribute("aria-invalid")).toBe("true");
    expect(descErrorId).toBeTruthy();
    const descAlert = document.getElementById(descErrorId!);
    expect(descAlert?.getAttribute("role")).toBe("alert");
    expect(descAlert?.textContent).toBe("Description is required");
    expect(descInput.className).toContain("--ks-danger");
  });

  it("calls onClearFieldError when editing invalid inputs", () => {
    const onClearFieldError = vi.fn();
    const view = render(() => (
      <TransactionForm
        {...baseProps({
          fieldErrors: {
            amount: "Amount must be greater than 0",
            description: "Description is required",
          },
          onClearFieldError,
        })}
      />
    ));

    fireEvent.input(view.getByTestId("transactions-form-description"), {
      target: { value: "Supplies" },
    });
    expect(onClearFieldError).toHaveBeenCalledWith("description");

    fireEvent.input(view.getByTestId("transactions-form-amount"), {
      target: { value: "250" },
    });
    expect(onClearFieldError).toHaveBeenCalledWith("amount");
  });

  it("focuses the first invalid field in visual order when validationAttempt increments", () => {
    const [fieldErrors, setFieldErrors] = createSignal<
      Partial<Record<TransactionFormField, string>>
    >({
      description: "Description is required",
      amount: "Amount must be greater than 0",
    });
    const [attempt, setAttempt] = createSignal(0);

    const view = render(() => (
      <TransactionForm
        {...baseProps()}
        fieldErrors={fieldErrors()}
        validationAttempt={attempt()}
      />
    ));

    const amountInput = view.getByTestId("transactions-form-amount");
    const descInput = view.getByTestId("transactions-form-description");

    setAttempt(1);
    expect(document.activeElement).toBe(amountInput);

    setFieldErrors({ description: "Description is required" });
    setAttempt(2);
    expect(document.activeElement).toBe(descInput);
  });

  it("renders Uncategorised placeholder without em dashes", () => {
    const view = render(() => <TransactionForm {...baseProps()} />);
    const trigger = view.getByTestId("subcategory-select");
    expect(trigger.textContent).toContain("Uncategorised");
    expect(trigger.textContent).not.toContain("\u2014");
  });

  it("still renders the top error banner for form-wide server errors", () => {
    const view = render(() => (
      <TransactionForm {...baseProps({ error: "Server error saving entry" })} />
    ));
    const banner = view.getByTestId("transactions-form-error");
    expect(banner.textContent).toBe("Server error saving entry");
  });

  it("highlights account picker radiogroup with aria-invalid and inline alert", () => {
    const onClearFieldError = vi.fn();
    const view = render(() => (
      <TransactionForm
        {...baseProps({
          accounts: [
            { id: 1, name: "Cash", type: "cash" },
            { id: 2, name: "Bank", type: "bank" },
          ],
          fieldErrors: { sourceAccount: "Choose an account" },
          onClearFieldError,
        })}
      />
    ));

    const group = view.getByRole("radiogroup", { name: "Paid from" });
    expect(group.getAttribute("aria-invalid")).toBe("true");
    const errId = group.getAttribute("aria-describedby");
    expect(errId).toBeTruthy();
    expect(document.getElementById(errId!)?.textContent).toBe(
      "Choose an account",
    );
    expect(group.className).toContain("--ks-danger");

    fireEvent.click(view.getByRole("radio", { name: "Cash" }));
    expect(onClearFieldError).toHaveBeenCalledWith("sourceAccount");
  });

  it("renders destError alert without dangling aria-describedby when both transfer accounts are empty", () => {
    const view = render(() => (
      <TransactionForm
        {...baseProps({
          category: "business",
          accounts: [
            { id: 1, name: "Cash", type: "cash" },
            { id: 2, name: "Bank", type: "bank" },
          ],
          fieldErrors: {
            sourceAccount: "Pick source account",
            destAccount: "Pick destination account",
          },
        })}
      />
    ));

    const destTile = view.getByTestId("transactions-form-transfer-tile-to");
    expect(destTile.getAttribute("aria-invalid")).toBe("true");
    const destErrId = destTile.getAttribute("aria-describedby");
    expect(destErrId).toBeTruthy();
    const destAlert = document.getElementById(destErrId!);
    expect(destAlert?.getAttribute("role")).toBe("alert");
    expect(destAlert?.textContent).toBe("Pick destination account");
  });
});
