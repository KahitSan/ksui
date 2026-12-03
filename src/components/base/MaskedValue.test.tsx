import { cleanup, render } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { afterEach, describe, expect, it } from "vitest";
import { MaskedValue, MASKED_PHP, MASKED_VALUE } from "../../index";

afterEach(cleanup);

describe("MaskedValue", () => {
  it("keeps the currency symbol and nothing of the amount", () => {
    expect(MASKED_PHP).toBe(`₱ ${MASKED_VALUE}`);
    expect(MASKED_PHP).not.toMatch(/\d/);
  });

  it("hides the dots from screen readers and says the value is hidden", () => {
    const [money, setMoney] = createSignal(false);
    const { container } = render(() => <MaskedValue money={money()} />);
    const dots = () => container.querySelector('[aria-hidden="true"]')!.textContent;
    expect(dots()).toBe(MASKED_VALUE);
    expect(container.querySelector(".sr-only")!.textContent).toBe("hidden");
    setMoney(true);
    expect(dots()).toBe(MASKED_PHP);
  });
});
