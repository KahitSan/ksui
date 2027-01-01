import { describe, expect, it } from "vitest";
import { render } from "@solidjs/testing-library";
import FormField from "./FormField";

describe("FormField", () => {
  it("associates optional id with its label", () => {
    const { getByLabelText } = render(() => (
      <FormField label="Amount" id="amount-field">
        <input id="amount-field" />
      </FormField>
    ));
    expect(getByLabelText("Amount").id).toBe("amount-field");
  });

  it("preserves unlabeled-control compatibility when id is omitted", () => {
    const { getByText } = render(() => (
      <FormField label="Notes">
        <textarea />
      </FormField>
    ));
    expect(getByText("Notes")).toBeTruthy();
  });

  it("renders inline error directly below children with role=alert and hides hint", () => {
    const { getByRole, queryByText, container } = render(() => (
      <FormField
        label="Email"
        id="email-field"
        hint="We will never share it"
        error="Email is required"
        errorId="email-error"
      >
        <input id="email-field" aria-invalid="true" aria-describedby="email-error" />
      </FormField>
    ));
    const alert = getByRole("alert");
    expect(alert.id).toBe("email-error");
    expect(alert.textContent).toBe("Email is required");
    expect(alert.previousElementSibling).toBe(container.querySelector("#email-field"));
    expect(queryByText("We will never share it")).toBeNull();
  });

  it("shows hint when error is empty or omitted", () => {
    const { getByText, queryByRole } = render(() => (
      <FormField label="Email" hint="Optional" error="">
        <input />
      </FormField>
    ));
    expect(getByText("Optional")).toBeTruthy();
    expect(queryByRole("alert")).toBeNull();
  });
});
