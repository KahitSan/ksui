import { describe, expect, it, vi } from "vitest";
import { fireEvent, render } from "@solidjs/testing-library";
import RolePill, { formatRoleLabel } from "./RolePill";

describe("formatRoleLabel", () => {
  it("normalizes uppercase and snake_case codes to Title Case", () => {
    expect(formatRoleLabel("SUPERUSER")).toBe("Superuser");
    expect(formatRoleLabel("office_staff")).toBe("Office Staff");
    expect(formatRoleLabel("member")).toBe("Member");
  });

  it("preserves mixed-case custom role names and @-prefixed names", () => {
    expect(formatRoleLabel("Front Desk")).toBe("Front Desk");
    expect(formatRoleLabel("IT Admin")).toBe("IT Admin");
    expect(formatRoleLabel("@everyone")).toBe("@everyone");
  });
});

describe("RolePill", () => {
  it("renders a calm neutral pill with Title Case label and no dot by default", () => {
    const { getByTestId } = render(() => <RolePill label="SUPERUSER" testId="pill" />);
    const pill = getByTestId("pill");
    expect(pill.textContent).toBe("Superuser");
    expect(pill.className).toContain("rounded-md");
    expect(pill.className).toContain("text-xs");
    expect(pill.className).toContain("font-medium");
    expect(pill.querySelector(".w-1\\.5")).toBeNull();
    expect(pill.querySelector("button")).toBeNull();
  });

  it("renders a 6px dot when dotColor or tone is provided", () => {
    const { getByTestId } = render(() => (
      <>
        <RolePill label="Accountant" dotColor="var(--ks-info,#38bdf8)" testId="explicit" />
        <RolePill label="Superuser" tone="accent" testId="tone" />
      </>
    ));
    const explicitDot = getByTestId("explicit").querySelector(".w-1\\.5.h-1\\.5.rounded-full") as HTMLElement;
    expect(explicitDot).not.toBeNull();
    expect(explicitDot.style.background).toContain("var(--ks-info");

    const toneDot = getByTestId("tone").querySelector(".w-1\\.5.h-1\\.5.rounded-full") as HTMLElement;
    expect(toneDot).not.toBeNull();
    expect(toneDot.getAttribute("aria-hidden")).toBe("true");
  });

  it("renders an accessible remove button and stops click propagation when onRemove is provided", () => {
    const onRemove = vi.fn();
    const onParentClick = vi.fn();
    const { getByRole } = render(() => (
      <div onClick={onParentClick}>
        <RolePill label="Director" dotColor="var(--ks-success,#10b981)" onRemove={onRemove} />
      </div>
    ));
    const removeBtn = getByRole("button", { name: "Remove Director" });
    fireEvent.click(removeBtn);
    expect(onRemove).toHaveBeenCalledTimes(1);
    expect(onParentClick).not.toHaveBeenCalled();
  });

  it("uses custom removeLabel when provided", () => {
    const { getByRole } = render(() => (
      <RolePill label="Editor" onRemove={() => {}} removeLabel="Remove Editor role" />
    ));
    expect(getByRole("button", { name: "Remove Editor role" })).toBeTruthy();
  });
});
