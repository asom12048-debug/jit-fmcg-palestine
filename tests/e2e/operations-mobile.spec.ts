import { expect, test } from "@playwright/test";

for (const kind of ["admin", "accounting", "field"] as const) {
 for (const width of [320, 390]) {
  test(`${kind} workspace fits ${width}px and keeps the mobile menu usable`, async ({ page }) => {
   await page.setViewportSize({ width, height: 760 });
   await page.goto(`/shell-e2e/operations?kind=${kind}`);
   await expect(page.getByRole("heading", { name: "واجهة اختبار الجوال" })).toBeVisible();
   const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);
   expect(await fits()).toBe(true);
   const table = page.getByTestId("operations-wide-table");
   expect(await table.evaluate(el => el.scrollWidth > el.clientWidth)).toBe(true);
   const menuButton = page.getByRole("button", { name: "القائمة", exact: true });
   const menuBounds = await menuButton.boundingBox();
   if (!menuBounds) throw new Error("The mobile navigation button is not visible.");
   await menuButton.click({ position: { x: menuBounds.width - 6, y: menuBounds.height / 2 } });
   const search = page.getByRole("searchbox", { name: "بحث في أقسام المساحة" });
   await expect(search).toBeVisible();
   await search.fill("zzz");
   await expect(page.getByRole("status").filter({ hasText: "ما في أقسام مطابقة" })).toBeVisible();
   await search.press("Escape");
   await expect(page.getByRole("button", { name: "القائمة", exact: true })).toBeFocused();
   expect(await fits()).toBe(true);
   if (kind === "field") {
    const mobileNavigation = page.getByRole("navigation", { name: "التنقل الميداني" });
    await expect(mobileNavigation.getByRole("link", { name: "الوردية والتسليم" })).toHaveAttribute("href", "/driver");
    await expect(mobileNavigation.getByRole("link", { name: "مواقع المحلات" })).toHaveAttribute("href", "/driver/locations");
    const link = page.getByRole("link", { name: "افتح اتجاهات التوصيل" });
    await expect(link).toHaveAttribute("href", /destination=31\.9%2C35\.2/);
    expect((await link.boundingBox())?.height).toBeGreaterThanOrEqual(44);
   }
   if (kind === "accounting") {
    const mobileNavigation = page.getByRole("navigation", { name: "التنقل المالي" });
    await expect(mobileNavigation.getByRole("link", { name: "المتابعة" })).toHaveAttribute("href", "/accounting/overview");
    await expect(mobileNavigation.getByRole("link", { name: "الذمم" })).toHaveAttribute("href", "/accounting/receivables");
    await expect(mobileNavigation.getByRole("link", { name: "الورديات" })).toHaveAttribute("href", "/accounting/shifts");
   }
  });
 }
}
