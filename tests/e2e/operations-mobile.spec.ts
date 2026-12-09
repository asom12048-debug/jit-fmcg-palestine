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
   await page.getByRole("button", { name: "القائمة", exact: true }).click();
   const search = page.getByRole("searchbox", { name: "بحث في أقسام المساحة" });
   await expect(search).toBeVisible();
   await search.fill("zzz");
   await expect(page.getByRole("status").filter({ hasText: "ما في أقسام مطابقة" })).toBeVisible();
   await search.press("Escape");
   await expect(page.getByRole("button", { name: "القائمة", exact: true })).toBeFocused();
   expect(await fits()).toBe(true);
   if (kind === "field") {
    const link = page.getByRole("link", { name: "افتح اتجاهات التوصيل" });
    await expect(link).toHaveAttribute("href", /destination=31\.9%2C35\.2/);
    expect((await link.boundingBox())?.height).toBeGreaterThanOrEqual(44);
   }
  });
 }
}
