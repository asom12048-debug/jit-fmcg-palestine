import { expect, test, type Page } from "@playwright/test";

const insights = {
  wallet: "100",
  streak: 2,
  todayOrders: 1,
  dailyOrderLimit: 8,
  todaySpend: "70",
  maxDailySpend: "500",
  remainingDailySpend: "430",
  recommendations: [],
  message: "بيانات اختبار التركيز",
};

const product = {
  id: "p1",
  name: "مياه معدنية",
  category: "مشروبات",
  unitSize: "كرتونة",
  wholesalePrice: "20",
  discountPercentage: "10",
  cashbackPercentage: "5",
  netPrice: "18",
};

async function openCatalog(page: Page) {
  await page.route("**/api/retailer/insights", (route) => route.fulfill({ json: { ok: true, data: insights, requestId: "e2e-insights" } }));
  await page.route("**/api/products", (route) => route.fulfill({ json: { ok: true, data: [product], requestId: "e2e-products" } }));
  await page.goto("/catalog-e2e");
  await expect(page.getByText(product.name, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "أضف للسلة", exact: true }).click();
}

test("ينقل التركيز إلى سلة الطلب ويعيده إلى زر الفتح عند Escape", async ({ page }) => {
  await openCatalog(page);
  const opener = page.getByRole("button", { name: "عرض السلة (1)" }).first();
  await opener.focus();
  await opener.click();
  const dialog = page.getByRole("dialog", { name: "سلة المشتريات" });
  await expect(dialog).toBeVisible();
  await expect(page.getByRole("button", { name: "إغلاق السلة" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
});

test("يعيد التركيز إلى زر الفتح بعد الإغلاق بزر الحوار", async ({ page }) => {
  await openCatalog(page);
  const opener = page.getByRole("button", { name: "عرض السلة (1)" }).first();
  await opener.focus();
  await opener.click();
  const dialog = page.getByRole("dialog", { name: "سلة المشتريات" });
  const closeButton = page.getByRole("button", { name: "إغلاق السلة" });
  await expect(dialog).toBeVisible();
  await expect(closeButton).toBeFocused();
  await closeButton.click();
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
});

test("يغلق سلة الطلب بالنقر على الخلفية ويعيد التركيز إلى زر الفتح", async ({ page }) => {
  await openCatalog(page);
  const opener = page.getByRole("button", { name: "عرض السلة (1)" }).first();
  await opener.focus();
  await opener.click();
  const dialog = page.getByRole("dialog", { name: "سلة المشتريات" });
  await expect(dialog).toBeVisible();
  await page.locator(".drawer-layer").dispatchEvent("mousedown");
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
});

test("لا يغلق سلة الطلب عند النقر داخل الحوار", async ({ page }) => {
  await openCatalog(page);
  await page.getByRole("button", { name: "عرض السلة (1)" }).first().click();
  const dialog = page.getByRole("dialog", { name: "سلة المشتريات" });
  await dialog.getByRole("heading", { name: "سلة المشتريات" }).click();
  await expect(dialog).toBeVisible();
});

test("يحصر Tab وShift+Tab داخل سلة الطلب", async ({ page }) => {
  await openCatalog(page);
  await page.getByRole("button", { name: "عرض السلة (1)" }).first().click();
  const dialog = page.getByRole("dialog", { name: "سلة المشتريات" });
  const first = page.getByRole("button", { name: "إغلاق السلة" });
  const last = page.getByRole("button", { name: "تأكيد الطلب", exact: true });
  await expect(first).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(last).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(first).toBeFocused();
  await expect(dialog).toBeVisible();
});

test("يدير التركيز في حوار التأكيد المتداخل ثم يعيده إلى سلة الطلب", async ({ page }) => {
  await openCatalog(page);
  await page.getByRole("button", { name: "عرض السلة (1)" }).first().click();
  const cartDialog = page.getByRole("dialog", { name: "سلة المشتريات" });
  const clearButton = page.getByRole("button", { name: "تفريغ السلة" });
  await clearButton.click();
  const confirmation = page.getByRole("alertdialog", { name: "تفريغ السلة؟" });
  const cancelButton = confirmation.getByRole("button", { name: "إلغاء" });
  await expect(confirmation).toBeVisible();
  await expect(cancelButton).toBeFocused();
  await cancelButton.click();
  await expect(confirmation).toBeHidden();
  await expect(cartDialog).toBeVisible();
  await expect(clearButton).toBeFocused();
});

test("يقفل تمرير الصفحة أثناء الحوار ويستعيده بعد الإغلاق", async ({ page }) => {
  await openCatalog(page);
  await page.getByRole("button", { name: "عرض السلة (1)" }).first().click();
  await expect.poll(() => page.evaluate(() => document.body.style.overflow)).toBe("hidden");
  await page.keyboard.press("Escape");
  await expect.poll(() => page.evaluate(() => document.body.style.overflow)).toBe("");
});
