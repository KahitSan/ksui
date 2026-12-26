import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@solidjs/testing-library";
import PaymentAccountPicker, { type PaymentAccountOption } from "./PaymentAccountPicker";

const ACCOUNT: PaymentAccountOption = {
  id: 1,
  name: "Main Checking",
  type: "bank",
};

describe("PaymentAccountPicker", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("keeps the selected account visible with a trailing spinner while loading", async () => {
    let resolveFetch!: (res: Response) => void;
    vi.stubGlobal(
      "fetch",
      vi.fn(
        () =>
          new Promise<Response>((resolve) => {
            resolveFetch = resolve;
          }),
      ),
    );

    render(() => <PaymentAccountPicker selected={ACCOUNT} onChange={() => {}} />);

    const trigger = screen.getByTestId("payment-account-picker-trigger");
    expect(trigger.textContent).toContain("Main Checking");
    expect(trigger.textContent).toContain("Bank");
    expect(screen.getByTestId("payment-account-picker-refresh-spinner")).toBeTruthy();

    resolveFetch(new Response(JSON.stringify({ data: [ACCOUNT] }), { status: 200 }));
    await vi.waitFor(() => {
      expect(screen.queryByTestId("payment-account-picker-refresh-spinner")).toBeNull();
    });
    expect(trigger.textContent).toContain("Main Checking");
  });
});
