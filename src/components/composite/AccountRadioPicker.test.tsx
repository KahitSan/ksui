import { render } from "@solidjs/testing-library";
import { describe, expect, it, vi } from "vitest";
import AccountRadioPicker from "./AccountRadioPicker";

describe("AccountRadioPicker", () => {
  it("renders a single-column mobile and two-column desktop radiogroup grid", () => {
    const onChange = vi.fn();
    const view = render(() => (
      <AccountRadioPicker
        ariaLabel="Paid from"
        value="1"
        onChange={onChange}
        accounts={[
          { id: 1, name: "UnionBank Business Checking Account", type: "bank" },
          { id: 2, name: "BPI Corporate Savings Account", type: "bank" },
        ]}
      />
    ));

    const group = view.getByRole("radiogroup", { name: "Paid from" });
    expect(group.className).toContain("grid-cols-1");
    expect(group.className).toContain("sm:grid-cols-2");
    expect(group.className).not.toContain("sm:grid-cols-3");
  });
});
