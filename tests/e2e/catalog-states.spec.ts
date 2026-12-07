import { expect, test, type Page } from "@playwright/test";

const insights = { wallet:"100", streak:2, todayOrders:1, dailyOrderLimit:8, todaySpend:"70", maxDailySpend:"500", remainingDailySpend:"430", recommendations:[], lastOrderId:null, message:"بيانات اختبار الكتالوج" };
const product = { id:"p1", name:"مياه معدنية", category:"مشروبات", unitSize:"كرتونة", price:"20", netPrice:"18", cashbackPercentage:"10", cashbackAmount:"2", active:true };
async function mockInsights(page: Page) { await page.route("**/api/retailer/insights", r=>r.fulfill({ json: insights })); }

test("يعرض حالة التحميل ثم المنتجات", async ({ page }) => {
  await mockInsights(page);
  await page.route("**/api/products", async route => { await new Promise(r=>setTimeout(r,700)); await route.fulfill({ json:[product] }); });
  await page.goto("/catalog-e2e");
  await expect(page.getByRole("status", { name:/جارٍ تحميل الكتالوج/ })).toBeVisible();
  await expect(page.getByText("مياه معدنية", { exact:true })).toBeVisible();
});

test("يعرض الخطأ ثم يتعافى بعد إعادة المحاولة", async ({ page }) => {
  await mockInsights(page); let calls=0;
  await page.route("**/api/products", route => ++calls===1 ? route.fulfill({ status:500, json:{ error:"test" } }) : route.fulfill({ json:[product] }));
  await page.goto("/catalog-e2e");
  await expect(page.getByRole("alert")).toContainText("لم نتمكن من جلب المنتجات الآن");
  await page.getByRole("button", { name:"إعادة تحميل الكتالوج" }).click();
  await expect(page.getByText("مياه معدنية", { exact:true })).toBeVisible();
});

test("يعرض حالة الكتالوج الفارغ", async ({ page }) => {
  await mockInsights(page); await page.route("**/api/products", r=>r.fulfill({ json:[] }));
  await page.goto("/catalog-e2e");
  await expect(page.getByRole("heading", { name:"لا توجد منتجات متاحة حاليًا" })).toBeVisible();
  await expect(page.getByRole("button", { name:"التحقق من المنتجات مجددًا" })).toBeVisible();
});

test("يعرض حالة عدم وجود نتائج ويعيد ضبطها", async ({ page }) => {
  await mockInsights(page); await page.route("**/api/products", r=>r.fulfill({ json:[product] }));
  await page.goto("/catalog-e2e");
  await page.getByPlaceholder("ابحث عن صنف أو فئة").fill("قهوة");
  await expect(page.getByRole("heading", { name:"لا توجد نتائج بهذه المواصفات" })).toBeVisible();
  await page.getByRole("button", { name:"عرض جميع المنتجات" }).click();
  await expect(page.getByText("مياه معدنية", { exact:true })).toBeVisible();
});
