import { describe, expect, it } from "vitest";
import { render } from "@solidjs/testing-library";
import FormErrorBanner from "./FormErrorBanner";

describe("FormErrorBanner", () => {
  it("renders nothing when message is falsy", () => {
    const { container } = render(() => <FormErrorBanner message="" />);
    expect(container.querySelector('[role="alert"]')).toBeNull();
  });

  it("renders a bordered semantic alert with danger icon and message", () => {
    const { container } = render(() => (
      <FormErrorBanner message="Action is not permitted." class="mt-3" />
    ));
    const alert = container.querySelector('[role="alert"]')!;
    expect(alert).not.toBeNull();
    expect(alert.className).toContain("--ks-danger-bg");
    expect(alert.className).toContain("--ks-danger-border");
    expect(alert.className).toContain("--ks-danger-fg");
    expect(alert.className).toContain("mt-3");
    expect(alert.querySelector("svg")).not.toBeNull();
    expect(alert.textContent).toContain("Action is not permitted.");
  });
});
