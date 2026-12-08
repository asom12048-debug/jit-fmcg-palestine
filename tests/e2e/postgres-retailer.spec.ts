import { expect, test } from "@playwright/test";

test.skip(process.env.RUN_DB_E2E !== "true", "requires the PostgreSQL E2E harness");

test("loads the retailer catalog from PostgreSQL without API mocks", async ({ page }) => {
  const productsResponse = page.waitForResponse(response => response.url().includes("/api/products") && response.request().method() === "GET");
  await page.goto("/catalog-e2e");
  const response = await productsResponse;
  expect(response.ok()).toBe(true);
  const payload = await response.json();
  expect(payload.ok).toBe(true);
  expect(Array.isArray(payload.data)).toBe(true);
  expect(payload.data.length).toBeGreaterThan(0);
  await expect(page.getByRole("button", { name: "إضافة للسلة" }).first()).toBeVisible();
  await page.getByRole("button", { name: "إضافة للسلة" }).first().click();
  await expect(page.getByRole("button", { name: /مراجعة السلة \(1\)/ })).toBeVisible();
});
