import { expect, test } from "@playwright/test";

const widths = [320, 360, 390, 430];

for (const width of widths) {
  test(`professional shell fits ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/shell-e2e");

    await expect(page.getByText("جلسة نشطة", { exact: true })).toBeVisible();
    await expect(page.locator('a[aria-current="page"]')).toHaveAttribute("href", "/shell-e2e");

    const hasOverflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
    expect(hasOverflow).toBe(false);

    const targets = page.locator(".main-nav a:visible, .logout-button:visible");
    const count = await targets.count();
    expect(count).toBeGreaterThan(0);
    for (let index = 0; index < count; index += 1) {
      const box = await targets.nth(index).boundingBox();
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(40);
    }
  });
}
