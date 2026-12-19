import { expect, test, type Page } from "@playwright/test";

const insights = { wallet: "100", streak: 2, todayOrders: 1, dailyOrderLimit: 8, todaySpend: "70", maxDailySpend: "500", remainingDailySpend: "430", recommendations: [], message: "بيانات اختبار الكتالوج" };
const product = { id: "p1", name: "مياه معدنية", category: "مشروبات", unitSize: "كرتونة", wholesalePrice: "20", discountPercentage: "10", cashbackPercentage: "5", netPrice: "18" };
const productsResponse = (data: typeof product[]) => ({ ok: true, data, requestId: "e2e-products" });
async function mockInsights(page: Page) {
  await page.route("**/api/retailer/insights", route => route.fulfill({ json: { ok: true, data: insights, requestId: "e2e-insights" } }));
}

test("يعرض حالة التحميل ثم المنتجات", async ({ page }) => {
  await mockInsights(page);
  let releaseProducts!: () => void;
  const released = new Promise<void>(resolve => { releaseProducts = resolve; });
  let intercepted = 0;
  await page.route("**/api/products", async route => { intercepted++; await released; await route.fulfill({ json: productsResponse([product]) }); });
  try {
    await page.goto("/catalog-e2e");
    const loading = page.locator(".store-loading");
    await expect(loading).toBeAttached();
    await expect(loading).toHaveAttribute("role", "status");
    await expect(loading).toHaveAttribute("aria-busy", "true");
    await expect(loading).toContainText("جارٍ تحميل المنتجات...");
    releaseProducts();
    await expect(page.getByText(product.name, { exact: true })).toBeVisible();
    await expect(loading).toHaveCount(0);
    expect(intercepted).toBeGreaterThan(0);
  } finally { releaseProducts(); }
});

test("يعرض الخطأ ثم يتعافى بعد إعادة المحاولة", async ({ page }) => {
  await mockInsights(page);
  let calls = 0;
  await page.route("**/api/products", route => ++calls === 1
    ? route.fulfill({ status: 500, json: { ok: false, error: { code: "TEST_ERROR", message: "test" }, requestId: "e2e-products-error" } })
    : route.fulfill({ json: productsResponse([product]) }));
  await page.goto("/catalog-e2e");
  await expect(page.getByRole("alert", { name: "تعذر تحميل الصفحة" })).toBeVisible();
  await expect(page.getByRole("button", { name: "إعادة المحاولة" })).toBeVisible();
  expect(calls).toBe(1);
  await page.getByRole("button", { name: "إعادة المحاولة" }).click();
  await expect(page.getByText(product.name, { exact: true })).toBeVisible();
  expect(calls).toBe(2);
});

test("يعرض حالة الكتالوج الفارغ", async ({ page }) => {
  await mockInsights(page);
  let intercepted = 0;
  await page.route("**/api/products", route => { intercepted++; return route.fulfill({ json: productsResponse([]) }); });
  await page.goto("/catalog-e2e");
  await expect(page.getByRole("heading", { name: "لا توجد منتجات حاليًا" })).toBeVisible();
  await expect(page.getByRole("button", { name: "تحديث المنتجات" })).toBeVisible();
  expect(intercepted).toBeGreaterThan(0);
});

test("يعرض حالة عدم وجود نتائج ويعيد ضبطها", async ({ page }) => {
  await mockInsights(page);
  let intercepted = 0;
  await page.route("**/api/products", route => { intercepted++; return route.fulfill({ json: productsResponse([product]) }); });
  await page.goto("/catalog-e2e");
  await expect(page.getByText(product.name, { exact: true })).toBeVisible();
  await page.getByRole("searchbox", { name: "ابحث عن منتج" }).fill("قهوة");
  await expect(page.getByRole("heading", { name: "لا توجد نتائج مطابقة" })).toBeVisible();
  await page.getByRole("button", { name: "عرض المنتجات" }).click();
  await expect(page.getByText(product.name, { exact: true })).toBeVisible();
  expect(intercepted).toBeGreaterThan(0);
});
