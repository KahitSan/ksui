import { test, expect } from "@playwright/test";

test.describe("ResourcePage canonical modals", () => {
  for (const viewport of [
    { name: "desktop", width: 1440, height: 900 },
    { name: "tablet", width: 1024, height: 600 },
    { name: "mobile", width: 390, height: 844 },
  ]) {
    test(`keeps Create modal footer visible and scrollable body at ${viewport.name}`, async ({ page }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.goto("/");
      await page.getByTestId("contacts-add-btn").click();

      const modal = page.getByTestId("contacts-create-modal");
      await expect(modal).toBeVisible();
      const footer = page.getByTestId("contacts-create-footer");
      await expect(footer).toBeInViewport();
      await expect(footer.getByRole("button", { name: "Cancel" })).toBeInViewport();
      await expect(page.getByTestId("contacts-form-submit")).toBeInViewport();

      const layout = await page.evaluate(() => {
        const header = document.querySelector("[data-testid='contacts-create-modal'] .ksui-modal-header")!;
        const body = document.querySelector("[data-testid='contacts-create-body']")!;
        const footerEl = document.querySelector("[data-testid='contacts-create-footer']")!;
        return {
          headerTop: header.getBoundingClientRect().top,
          bodyTop: body.getBoundingClientRect().top,
          bodyBottom: body.getBoundingClientRect().bottom,
          footerTop: footerEl.getBoundingClientRect().top,
          footerBottom: footerEl.getBoundingClientRect().bottom,
          viewportHeight: window.innerHeight,
        };
      });

      expect(layout.footerBottom).toBeLessThanOrEqual(layout.viewportHeight + 1);
      expect(layout.bodyBottom).toBeLessThanOrEqual(layout.footerTop + 1);
      expect(layout.headerTop).toBeGreaterThanOrEqual(-1);

      await page.keyboard.press("Escape");
      await expect(page.getByTestId("contacts-add-btn")).toBeFocused();
    });
  }

  test("renders 2xl entity detail modal with clean header and footer actions", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    const row = page.getByText("Northstar Supply Co.");
    await expect(row).toBeVisible();
    await row.click();

    const modal = page.getByTestId("contacts-detail-modal");
    await expect(modal).toBeVisible();
    await expect(page.getByTestId("resource-entity-detail")).toBeVisible();

    const header = modal.locator(".ksui-modal-header");
    await expect(header.getByRole("button", { name: "Edit" })).toHaveCount(0);
    await expect(header.getByRole("button", { name: "Archive" })).toHaveCount(0);

    const footer = page.getByTestId("contacts-detail-footer");
    await expect(footer.getByRole("button", { name: "Archive" })).toBeInViewport();
    await expect(footer.getByRole("button", { name: "Close" })).toBeInViewport();
    await expect(footer.getByRole("button", { name: "Edit" })).toBeInViewport();

    await page.keyboard.press("Escape");
    await expect(modal).not.toBeVisible();
  });
});
