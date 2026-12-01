import { expect, test } from "@playwright/test";

test.describe("Shared behaviors e2e (SearchableSelect, BadgeSelect, DatePicker)", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
  });

  test("SearchableSelect opens, navigates with keyboard, selects, and restores focus", async ({
    page,
  }) => {
    const trigger = page.getByTestId("searchable-select-trigger");
    await expect(trigger).toHaveAttribute("data-state", "closed");

    await trigger.click();
    await expect(trigger).toHaveAttribute("data-state", "open");
    const combobox = page.getByRole("combobox", { name: "Search options" });
    await expect(combobox).toBeFocused();

    await page.keyboard.press("End");
    await page.keyboard.press("Enter");
    await expect(trigger).toHaveAttribute("data-state", "closed");
    await expect(trigger).toBeFocused();
  });

  test("BadgeSelect opens, supports typeahead + Enter, and restores focus", async ({ page }) => {
    const trigger = page.getByTestId("badge-select-trigger");
    await expect(trigger).toHaveAttribute("data-state", "closed");
    await expect(trigger).toHaveText("Open");

    await trigger.click();
    await expect(trigger).toHaveAttribute("data-state", "open");
    await expect(page.getByRole("listbox")).toBeVisible();

    await page.keyboard.press("c");
    await page.keyboard.press("Enter");
    await expect(trigger).toHaveText("Closed");
    await expect(trigger).toHaveAttribute("data-state", "closed");
    await expect(trigger).toBeFocused();
  });

  test("DatePicker supports 2D grid keyboard navigation and sets data-state", async ({ page }) => {
    const section = page.getByTestId("datepicker-section");
    const trigger = section.getByRole("button").first();
    await expect(trigger).toHaveAttribute("data-state", "closed");

    await trigger.click();
    await expect(trigger).toHaveAttribute("data-state", "open");
    const popover = page.getByTestId("datepicker-popover");
    await expect(popover).toHaveAttribute("data-state", "open");

    const grid = popover.getByRole("grid");
    const firstCell = grid.locator("button").first();
    const eighthCell = grid.locator("button").nth(7);
    await firstCell.focus();
    await page.keyboard.press("ArrowDown");
    await expect(eighthCell).toBeFocused();
  });
});
