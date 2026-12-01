import { fireEvent, render } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { describe, expect, it } from "vitest";
import { checkPattern } from "../../test/check-pattern";
import RadioCardGroup from "./RadioCardGroup";

const OPTIONS = [
  { id: "cash", label: "Cash" },
  { id: "gcash", label: "GCash" },
  { id: "bank", label: "Bank" },
];

describe("RadioCardGroup", () => {
  it("passes checkPattern and moves selection with arrows, Home, and End", async () => {
    const { container, getByRole } = render(() => {
      const [val, setVal] = createSignal<string | null>("cash");
      return (
        <RadioCardGroup
          options={OPTIONS}
          value={val()}
          onChange={setVal}
          keyOf={(o) => o.id}
          labelOf={(o) => o.label}
          ariaLabel="Payment method"
        />
      );
    });

    await checkPattern(container, "radio-group");

    const group = getByRole("radiogroup");
    fireEvent.keyDown(group, { key: "ArrowRight" });
    expect(container.querySelectorAll('[role="radio"]')[1]!.getAttribute("aria-checked")).toBe("true");

    fireEvent.keyDown(group, { key: "End" });
    expect(container.querySelectorAll('[role="radio"]')[2]!.getAttribute("aria-checked")).toBe("true");

    fireEvent.keyDown(group, { key: "Home" });
    expect(container.querySelectorAll('[role="radio"]')[0]!.getAttribute("aria-checked")).toBe("true");
  });
});
