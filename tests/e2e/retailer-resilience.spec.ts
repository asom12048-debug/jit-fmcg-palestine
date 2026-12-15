import { expect, test, type Page } from "@playwright/test";

const product = {
  id: "p1", name: "مياه معدنية", category: "مشروبات", unitSize: "كرتونة",
  wholesalePrice: "20", discountPercentage: "10", cashbackPercentage: "5", netPrice: "18",
};

async function mockProducts(page: Page) {
  await page.route("**/api/products", route => route.fulfill({ json: { ok: true, data: [product], requestId: "products" } }));
}

test("يبقي الكتالوج والسلة متاحين عند فشل insights", async ({ page }) => {
  await mockProducts(page);
  await page.route("**/api/retailer/insights", route => route.fulfill({
    status: 500,
    json: { ok: false, error: { code: "P2022", message: "تعذر تحميل مؤشرات المتجر" }, requestId: "insights-error" },
  }));
  await page.goto("/catalog-e2e");
  await expect(page.getByText("مياه معدنية", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "إضافة للسلة" }).click();
  await expect(page.getByRole("button", { name: /مراجعة السلة \(1\)/ })).toBeVisible();
  await expect(page.locator(".inline-alert.warning")).toContainText("مؤشرات المتجر");
  await page.getByRole("button", { name: /مراجعة السلة \(1\)/ }).click();
  await expect(page.getByRole("dialog", { name: "سلة الطلب" })).toBeVisible();
  await expect(page.getByRole("dialog").getByText("غير متاح مؤقتًا", { exact: true })).toBeVisible();
  await expect(page.getByLabel("استخدام رصيد الكاش باك المتاح وفق قواعد الحساب")).toBeDisabled();
  await expect(page.getByRole("button", { name: "تأكيد وإرسال الطلب" })).toBeEnabled();
});

test("لا يوجد تمرير أفقي في عرض 320px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await mockProducts(page);
  await page.route("**/api/retailer/insights", route => route.fulfill({ json: { ok: true, data: {
    wallet: "0", streak: 0, todayOrders: 0, dailyOrderLimit: 8, todaySpend: "0",
    maxDailySpend: "500", remainingDailySpend: "500", recommendations: [], message: "اختبار الهاتف",
  }, requestId: "insights" } }));
  await page.goto("/catalog-e2e");
  await expect(page.getByText("مياه معدنية", { exact: true })).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});
