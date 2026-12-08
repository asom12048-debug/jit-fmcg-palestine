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
  await page.getByRole("button", { name: "إضافة للسلة" }).click();
}

async function clickBackdropOutsideDialog(page: Page) {
  const layer = page.locator(".drawer-layer");
  const dialog = page.getByRole("dialog", { name: "سلة الطلب" });
  const [layerBox, dialogBox] = await Promise.all([layer.boundingBox(), dialog.boundingBox()]);
  expect(layerBox).not.toBeNull();
  expect(dialogBox).not.toBeNull();
  if (!layerBox || !dialogBox) throw new Error("تعذر تحديد حدود خلفية الحوار");

  const leftSpace = dialogBox.x - layerBox.x;
  const rightSpace = layerBox.x + layerBox.width - (dialogBox.x + dialogBox.width);
  const x = leftSpace >= rightSpace
    ? Math.max(1, leftSpace / 2)
    : Math.min(layerBox.width - 1, dialogBox.x + dialogBox.width - layerBox.x + rightSpace / 2);
  await layer.click({ position: { x, y: layerBox.height / 2 } });
}

test("ينقل التركيز إلى سلة الطلب ويعيده إلى زر الفتح عند Escape", async ({ page }) => {
  await openCatalog(page);
  const opener = page.getByRole("button", { name: /مراجعة السلة \(1\)/ }).first();
  await opener.focus();
  await opener.click();
  const dialog = page.getByRole("dialog", { name: "سلة الطلب" });
  await expect(dialog).toBeVisible();
  await expect(page.getByRole("button", { name: "إغلاق السلة" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
});

test("يعيد التركيز إلى زر الفتح بعد الإغلاق بزر الحوار", async ({ page }) => {
  await openCatalog(page);
  const opener = page.getByRole("button", { name: /مراجعة السلة \(1\)/ }).first();
  await opener.focus();
  await opener.click();
  const dialog = page.getByRole("dialog", { name: "سلة الطلب" });
  const closeButton = page.getByRole("button", { name: "إغلاق السلة" });
  await expect(dialog).toBeVisible();
  await expect(closeButton).toBeFocused();
  await closeButton.click();
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
});

test("يغلق سلة الطلب بالنقر على الخلفية ويعيد التركيز إلى زر الفتح", async ({ page }) => {
  await openCatalog(page);
  const opener = page.getByRole("button", { name: /مراجعة السلة \(1\)/ }).first();
  await opener.focus();
  await opener.click();
  const dialog = page.getByRole("dialog", { name: "سلة الطلب" });
  await expect(dialog).toBeVisible();
  await clickBackdropOutsideDialog(page);
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
});

test("لا يغلق سلة الطلب عند النقر داخل الحوار", async ({ page }) => {
  await openCatalog(page);
  await page.getByRole("button", { name: /مراجعة السلة \(1\)/ }).first().click();
  const dialog = page.getByRole("dialog", { name: "سلة الطلب" });
  await dialog.getByRole("heading", { name: "سلة الطلب" }).click();
  await expect(dialog).toBeVisible();
});

test("يحصر Tab وShift+Tab داخل سلة الطلب", async ({ page }) => {
  await openCatalog(page);
  await page.getByRole("button", { name: /مراجعة السلة \(1\)/ }).first().click();
  const dialog = page.getByRole("dialog", { name: "سلة الطلب" });
  const first = page.getByRole("button", { name: "إغلاق السلة" });
  const last = page.getByRole("button", { name: "تأكيد وإرسال الطلب" });
  await expect(first).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(last).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(first).toBeFocused();
  await expect(dialog).toBeVisible();
});

test("يدير التركيز في حوار التأكيد المتداخل ثم يعيده إلى سلة الطلب", async ({ page }) => {
  await openCatalog(page);
  await page.getByRole("button", { name: /مراجعة السلة \(1\)/ }).first().click();
  const clearButton = page.getByRole("button", { name: "تفريغ السلة" });
  await clearButton.click();
  const confirmation = page.getByRole("alertdialog", { name: "تفريغ السلة بالكامل؟" });
  await expect(confirmation).toBeVisible();
  await expect(page.getByRole("button", { name: "إلغاء" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(confirmation).toBeHidden();
  await expect(clearButton).toBeFocused();
  await expect(page.getByRole("dialog", { name: "سلة الطلب" })).toBeVisible();
});

test("يقفل تمرير الصفحة أثناء الحوار ويستعيده بعد الإغلاق", async ({ page }) => {
  await openCatalog(page);
  await page.getByRole("button", { name: /مراجعة السلة \(1\)/ }).first().click();
  await expect.poll(() => page.evaluate(() => document.body.style.overflow)).toBe("hidden");
  await page.keyboard.press("Escape");
  await expect.poll(() => page.evaluate(() => document.body.style.overflow)).toBe("");
});
