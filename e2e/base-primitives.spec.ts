import { test, expect } from "@playwright/test";

test.describe("Base primitives and DataTable upgrades", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
  });

  test("DataTable renders zero native <select> and exposes default EmptyState", async ({ page }) => {
    const emptyTable = page.getByTestId("showcase-datatable-empty");
    await expect(emptyTable.locator("select")).toHaveCount(0);
    await expect(emptyTable.getByTestId("empty-state-default-art")).toBeVisible();
    await expect(emptyTable.getByText("No matching rows")).toBeVisible();
    await expect(emptyTable.getByTestId("datatable-page-size")).toHaveAttribute("aria-label", "Rows per page");
  });

  test("Select and FilterSelect open popups, dim backdrop, and close on Escape", async ({ page }) => {
    const filter = page.getByTestId("e2e-filter-select");
    await filter.click();
    await expect(page.getByTestId("e2e-filter-select-backdrop")).toBeVisible();
    await expect(page.getByRole("option", { name: "Paused" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("e2e-filter-select-backdrop")).toHaveCount(0);
  });

  test("ConfirmModal opens as native dialog and closes on Cancel", async ({ page }) => {
    await page.getByTestId("e2e-confirm-open").click();
    const dialog = page.getByRole("dialog", { name: "Delete record?" });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toHaveCount(0);
  });

  test("IconStepper renders circular nodes with zero box-shadow glow", async ({ page }) => {
    const node = page.getByTestId("showcase-stepper").locator(".ksui-istep-node[data-state='active']");
    await expect(node).toBeVisible();
    const shadow = await node.evaluate((el) => getComputedStyle(el).boxShadow);
    expect(shadow).toBe("none");
  });

  test("ScrollableTabs has zero vertical bleed and shows overflow carets at 390x844", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const tabs = page.getByTestId("e2e-scrollable-tabs");
    await tabs.scrollIntoViewIfNeeded();
    const track = tabs.locator('[role="tablist"]');
    const dims = await track.evaluate((el) => ({
      scrollHeight: el.scrollHeight,
      clientHeight: el.clientHeight,
      scrollWidth: el.scrollWidth,
      clientWidth: el.clientWidth,
    }));
    expect(dims.scrollHeight).toBeLessThanOrEqual(dims.clientHeight);
    expect(dims.scrollWidth).toBeGreaterThan(dims.clientWidth);

    const rightCaret = tabs.getByRole("button", { name: "Scroll tabs right" });
    await expect(rightCaret).toBeVisible();
    await rightCaret.click();
    await expect(tabs.getByRole("button", { name: "Scroll tabs left" })).toBeVisible();
  });

  test("syncRowClass renders distinct pending, failed, and synced rows", async ({ page }) => {
    const rows = page.getByTestId("showcase-sync-rows");
    await expect(rows.locator("[data-sync-state='pending']")).toHaveClass(/ksui-sync-row-pending/);
    await expect(rows.locator("[data-sync-state='failed']")).toHaveClass(/ksui-sync-row-failed/);
    await expect(rows.locator("[data-sync-state='synced']")).toHaveClass(/ksui-sync-row-synced/);
  });
});
