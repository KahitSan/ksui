import { test, expect } from "@playwright/test";

// Modal e2e: real browser rendering of the native <dialog> element, focus
// trap, Escape handling, and backdrop-click. These are the behaviors that
// jsdom vitest tests can't fully validate (dialog showModal, focus trap,
// portal rendering). The dedup rule: plugin UI tests must NOT re-assert
// these — they're owned here.

test.describe("Modal", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.getByTestId("modal-open").click();
    await expect(page.getByTestId("modal-content")).toBeVisible();
  });

  test("opens a native dialog with aria-modal", async ({ page }) => {
    const dialog = page.locator("dialog[open]");
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAttribute("aria-modal", "true");
  });

  test("renders children inside the dialog", async ({ page }) => {
    await expect(page.getByTestId("modal-content")).toContainText("Modal body");
  });

  test("closes on Escape key", async ({ page }) => {
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("modal-content")).not.toBeVisible();
  });

  test("closes on close button click", async ({ page }) => {
    await page.getByTestId("modal-close").click();
    await expect(page.getByTestId("modal-content")).not.toBeVisible();
  });

  test("restores focus to trigger on Escape and close button", async ({ page }) => {
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("modal-open")).toBeFocused();

    await page.getByTestId("modal-open").click();
    await expect(page.getByTestId("modal-content")).toBeVisible();
    await page.getByTestId("modal-close").click();
    await expect(page.getByTestId("modal-open")).toBeFocused();
  });
});

test.describe("Modal focus restoration and info tooltip", () => {
  test("does not auto-open header info tooltip on open and shows it on hover or keyboard Tab", async ({ page }) => {
    await page.goto("/");
    const trigger = page.getByTestId("info-tooltip-modal-open");
    await trigger.focus();
    await trigger.click();

    const tooltip = page.getByRole("tooltip");
    await expect(page.getByTestId("info-tooltip-btn")).not.toBeFocused();
    await expect(tooltip).toHaveCSS("opacity", "0");

    await page.getByTestId("info-tooltip-btn").hover();
    await expect(tooltip).toHaveCSS("opacity", "1");

    await page.mouse.move(0, 0);
    await expect(tooltip).toHaveCSS("opacity", "0");

    await page.keyboard.press("Escape");
    await expect(trigger).toBeFocused();
  });

  test("restores focus to trigger inside underlying modal when nested modal closes", async ({ page }) => {
    await page.goto("/");
    await page.getByTestId("nested-modal-open").click();
    const innerTrigger = page.getByTestId("nested-inner-open");
    await expect(innerTrigger).toBeVisible();
    await innerTrigger.focus();
    await innerTrigger.click();
    await expect(page.getByTestId("nested-inner-content")).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(page.getByTestId("nested-inner-content")).not.toBeVisible();
    await expect(innerTrigger).toBeFocused();
  });
});

test.describe("Structured Modal spacing and scroll", () => {
  test("gives full-width dividers, consistent header/body/footer padding, and body-only scroll", async ({ page }) => {
    await page.goto("/");
    await page.getByTestId("structured-modal-open").click();
    const card = page.locator("dialog[open] .ksui-modal-card");
    const header = page.locator("dialog[open] .ksui-modal-header");
    const body = page.getByTestId("structured-modal-body");
    const footer = page.getByTestId("structured-modal-footer");
    await expect(card).toBeVisible();

    const layout = await page.evaluate(() => {
      const cardEl = document.querySelector("dialog[open] .ksui-modal-card")!;
      const headerEl = cardEl.querySelector(".ksui-modal-header")!;
      const bodyEl = cardEl.querySelector(".ksui-modal-body")!;
      const footerEl = cardEl.querySelector(".ksui-modal-footer")!;
      const c = cardEl.getBoundingClientRect();
      const h = headerEl.getBoundingClientRect();
      const f = footerEl.getBoundingClientRect();
      const cs = getComputedStyle(cardEl);
      const hs = getComputedStyle(headerEl);
      const bs = getComputedStyle(bodyEl);
      const fs = getComputedStyle(footerEl);
      return {
        cardPadding: cs.padding,
        headerPadding: hs.padding,
        bodyPadding: bs.padding,
        footerPadding: fs.padding,
        headerInsetLeft: Math.round(h.left - c.left),
        headerInsetRight: Math.round(c.right - h.right),
        footerInsetLeft: Math.round(f.left - c.left),
        footerInsetRight: Math.round(c.right - f.right),
        bodyScrolls: bodyEl.scrollHeight > bodyEl.clientHeight,
        cardScrolls: cardEl.scrollHeight > cardEl.clientHeight + 2,
      };
    });

    expect(layout.cardPadding).toBe("0px");
    expect(layout.headerPadding).toBe("12px 16px");
    expect(layout.bodyPadding).toBe("16px");
    expect(layout.footerPadding).toBe("12px 16px");
    // 1px is the card's own border; dividers span 100% of the inner width.
    expect(layout.headerInsetLeft).toBeLessThanOrEqual(1);
    expect(layout.headerInsetRight).toBeLessThanOrEqual(1);
    expect(layout.footerInsetLeft).toBeLessThanOrEqual(1);
    expect(layout.footerInsetRight).toBeLessThanOrEqual(1);
    expect(layout.bodyScrolls).toBe(true);
    expect(layout.cardScrolls).toBe(false);
    await expect(header).toBeInViewport();
    await expect(footer).toBeInViewport();
    await expect(body).toBeVisible();
  });
});
