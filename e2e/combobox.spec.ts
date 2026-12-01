import { expect, test } from "@playwright/test";

test.describe("ComboBox", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
  });

  test("navigates with keyboard, sets data-state/data-highlighted, selects, and clears", async ({
    page,
  }) => {
    const trigger = page.getByTestId("combo-box-trigger");
    await expect(trigger).toHaveAttribute("data-state", "closed");

    await trigger.click();
    const popup = page.getByTestId("combo-box-popup");
    await expect(popup).toBeVisible();
    await expect(popup).toHaveAttribute("data-state", "open");
    await expect(trigger).toHaveAttribute("data-state", "open");

    const input = page.getByTestId("combo-box-input");
    await expect(input).toBeFocused();
    await expect(page.getByTestId("combo-box-result-1")).toBeVisible();

    await page.keyboard.press("ArrowDown");
    const opt2 = popup.locator('li[role="option"]').nth(1);
    await expect(opt2).toHaveAttribute("data-highlighted", "");

    await page.keyboard.press("Enter");
    await expect(popup).toBeHidden();
    await expect(page.getByTestId("combobox-selected")).toHaveText("Client B");
    await expect(trigger).toBeFocused();

    await page.getByTestId("combo-box-clear").click();
    await expect(page.getByTestId("combobox-selected")).toHaveText("none");
  });

  test("closes on Escape and restores focus to trigger", async ({ page }) => {
    const trigger = page.getByTestId("combo-box-trigger");
    await trigger.click();
    await expect(page.getByTestId("combo-box-popup")).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(page.getByTestId("combo-box-popup")).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test("multi mode adds chips via keyboard and removes via Backspace", async ({ page }) => {
    const input = page.getByTestId("multi-combo-box-input");
    await input.click();
    await expect(page.getByTestId("multi-combo-box-popup")).toBeVisible();
    await expect(page.getByTestId("multi-combo-box-result-1")).toBeVisible();

    await page.keyboard.press("End");
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("multi-combo-box-chip-3")).toBeVisible();

    await page.keyboard.press("Backspace");
    await expect(page.getByTestId("multi-combo-box-chip-3")).toHaveCount(0);
  });

  test("is clickable when rendered inside a native <dialog> Modal", async ({ page }) => {
    await page.getByTestId("inmodal-combobox-open").click();
    await expect(page.getByTestId("inmodal-combobox-body")).toBeVisible();

    await page.getByTestId("inmodal-combo-box-trigger").click();
    const option = page.getByTestId("inmodal-combo-box-result-2");
    await expect(option).toBeVisible();
    await option.click();

    await expect(page.getByTestId("inmodal-combobox-selected")).toHaveText("Client B");
  });
});
