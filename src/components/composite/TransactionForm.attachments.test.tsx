// A host whose receipts are private supplies an authed byte route for each saved
// attachment; without it the tiles keep using the stored link.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, waitFor, screen } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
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

const image = {
  id: 3,
  file_name: "receipt.png",
  mime_type: "image/png",
  s3_link: "https://files.example.com/uploads/receipt.png",
};
const pdf = {
  id: 4,
  file_name: "receipt.pdf",
  mime_type: "application/pdf",
  s3_link: "https://files.example.com/uploads/receipt.pdf",
};

describe("TransactionForm saved attachments", () => {
  const fetchMock = vi.fn();
  let objectUrls = 0;

  beforeEach(() => {
    objectUrls = 0;
    fetchMock.mockReset();
    fetchMock.mockImplementation(async () => new Response("bytes", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(URL, "createObjectURL").mockImplementation(() => `blob:test/${++objectUrls}`);
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  const rawCalls = () =>
    fetchMock.mock.calls.map((c) => String(c[0])).filter((u) => u.startsWith("/raw/"));

  it("draws the stored link when no raw route is supplied", () => {
    render(() => <TransactionForm {...baseProps({ existingAttachments: [image, pdf] })} />);
    expect(screen.getByAltText("receipt.png").getAttribute("src")).toBe(image.s3_link);
    expect(screen.getByText("receipt.pdf").closest("a")!.getAttribute("href")).toBe(pdf.s3_link);
    expect(rawCalls()).toEqual([]);
  });

  it("streams each saved attachment from the supplied route and never uses the stored link", async () => {
    const { container } = render(() => (
      <TransactionForm
        {...baseProps({
          existingAttachments: [image, pdf],
          existingAttachmentRawHref: (a) => `/raw/${a.id}`,
        })}
      />
    ));
    await waitFor(() =>
      expect(screen.getByAltText("receipt.png").getAttribute("src")).toMatch(/^blob:/),
    );
    await waitFor(() =>
      expect(screen.getByText("receipt.pdf").closest("a")!.getAttribute("href")).toMatch(/^blob:/),
    );
    expect(rawCalls().sort()).toEqual(["/raw/3", "/raw/4"]);
    expect(container.innerHTML).not.toContain("files.example.com");
  });

  it("shows the unavailable tile when the route refuses", async () => {
    fetchMock.mockImplementation(async () => new Response("no", { status: 403 }));
    const { container } = render(() => (
      <TransactionForm
        {...baseProps({
          existingAttachments: [image],
          existingAttachmentRawHref: (a) => `/raw/${a.id}`,
        })}
      />
    ));
    await waitFor(() => expect(screen.getByText("Unavailable")).toBeTruthy());
    expect(container.innerHTML).not.toContain("files.example.com");
  });

  it("does not reload a receipt when the route result stays the same", async () => {
    const [version, setVersion] = createSignal(1);
    render(() => (
      <TransactionForm
        {...baseProps({ existingAttachments: [image] })}
        existingAttachmentRawHref={(a) => (version() > 0 ? `/raw/${a.id}` : undefined)}
      />
    ));
    await waitFor(() =>
      expect(screen.getByAltText("receipt.png").getAttribute("src")).toMatch(/^blob:/),
    );
    setVersion(2);
    expect(rawCalls()).toEqual(["/raw/3"]);
    expect(screen.getByAltText("receipt.png").getAttribute("src")).toBe("blob:test/1");
  });
});
