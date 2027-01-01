import { test, expect } from "@playwright/test";

// DataTable e2e: real browser rendering of the table grid, column headers,
// row data, and CSS injection. jsdom can't validate the injected <style>
// tag or the table's actual layout. The dedup rule: plugin UI tests must
// NOT re-assert "columns render headers" or "rows display data" — those
// are owned here.

test.describe("DataTable", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
  });

  test("renders column headers", async ({ page }) => {
    const table = page.getByTestId("datatable-section").locator("table");
    await expect(table.locator("th").nth(0)).toContainText("Name");
    await expect(table.locator("th").nth(1)).toContainText("Amount");
  });

  test("renders all data rows", async ({ page }) => {
    const table = page.getByTestId("datatable-section").locator("table");
    await expect(table.getByText("Alpha")).toBeVisible();
    await expect(table.getByText("Beta")).toBeVisible();
    await expect(table.getByText("Gamma")).toBeVisible();
  });

  test("injects the CSS style tag", async ({ page }) => {
    const style = page.locator("style#ksui-datatable-style");
    await expect(style).toBeAttached();
  });

  test("expands overflowing cells downward via borderless caret without triggering row click", async ({
    page,
  }) => {
    const wrap = page.getByTestId("expandable-table-wrap");
    const longCell = wrap.getByTestId("expandable-row-1");
    const shortCell = wrap.getByTestId("expandable-row-2");

    const caret = longCell.getByTestId("expandable-cell-caret");
    await expect(caret).toBeVisible();
    await expect(shortCell.getByTestId("expandable-cell-caret")).toHaveCount(0);

    const caretBox = await caret.boundingBox();
    const textBox = await longCell.locator(".ksui-expandable-primary").boundingBox();
    expect(caretBox).not.toBeNull();
    expect(textBox).not.toBeNull();
    expect(caretBox!.x).toBeLessThan(textBox!.x);

    await expect(longCell).toHaveAttribute("data-expanded", "false");
    const borderWidth = await caret.evaluate((el) => getComputedStyle(el).borderTopWidth);
    expect(borderWidth).toBe("0px");

    await caret.click();
    await expect(longCell).toHaveAttribute("data-expanded", "true");
    await expect(caret).toHaveAttribute("aria-expanded", "true");
    await expect(wrap.getByTestId("expandable-row-click")).toHaveText("none");

    const rotated = await longCell
      .locator(".ksui-expandable-caret-icon")
      .evaluate((el) => getComputedStyle(el).transform);
    expect(rotated).not.toBe("none");

    const whiteSpace = await longCell
      .locator(".ksui-expandable-primary")
      .evaluate((el) => getComputedStyle(el).whiteSpace);
    expect(whiteSpace).toBe("normal");
  });
});
