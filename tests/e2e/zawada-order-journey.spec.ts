import { randomUUID } from "node:crypto";
import { test, expect, type APIRequestContext } from "@playwright/test";

// Destructive E2E: use a dedicated seeded staging database, never production.
const env = process.env;
const ready = env.ZAWADA_E2E_DESTRUCTIVE === "true" && env.E2E_RETAILER_LOGIN && env.E2E_RETAILER_PASSWORD && env.E2E_ADMIN_LOGIN && env.E2E_ADMIN_PASSWORD && env.E2E_DRIVER_LOGIN && env.E2E_DRIVER_PASSWORD && env.E2E_DRIVER_ID && env.E2E_PRODUCT_ID && env.E2E_WAREHOUSE_ID;
async function login(ctx: APIRequestContext, email: string, password: string) {
  const csrf = await ctx.get("/api/auth/csrf");
  expect(csrf.ok()).toBe(true);
  const { csrfToken } = await csrf.json();
  const result = await ctx.post("/api/auth/callback/credentials", { form: { csrfToken, email, password, callbackUrl: "/", json: "true" }, maxRedirects: 0 });
  expect([200, 302, 303]).toContain(result.status());
  const session = await ctx.get("/api/auth/session");
  expect((await session.json()).user).toBeTruthy();
}

test("زوادة: صفحة تسجيل الدخول", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "تسجيل الدخول" })).toBeVisible();
  await expect(page.locator('input[name="email"]')).toBeVisible();
  await expect(page.locator('input[name="password"]')).toBeVisible();
});

test("زوادة: طلب ثم حجز وتجهيز وتحميل وتوصيل مع رفض المحاولات الخاطئة", async ({ playwright }) => {
  test.skip(!ready, "Requires ZAWADA_E2E_DESTRUCTIVE=true and isolated seeded staging credentials");
  const baseURL = test.info().project.use.baseURL;
  const retailer = await playwright.request.newContext({ baseURL });
  const admin = await playwright.request.newContext({ baseURL });
  const driver = await playwright.request.newContext({ baseURL });
  try {
    await login(retailer, env.E2E_RETAILER_LOGIN!, env.E2E_RETAILER_PASSWORD!);
    await login(admin, env.E2E_ADMIN_LOGIN!, env.E2E_ADMIN_PASSWORD!);
    await login(driver, env.E2E_DRIVER_LOGIN!, env.E2E_DRIVER_PASSWORD!);
    const payload = { items: [{ productId: env.E2E_PRODUCT_ID, quantity: 1 }], redeemCashback: false, idempotencyKey: randomUUID() };
    const created = await retailer.post("/api/orders", { data: payload });
    expect(created.status(), await created.text()).toBe(201);
    const order = (await created.json()).data.order as { id: string; finalPayableCod: string };
    const replay = await retailer.post("/api/orders", { data: payload });
    expect(replay.status()).toBe(200);
    expect((await replay.json()).data.replayed).toBe(true);
    const changed = await retailer.post("/api/orders", { data: { ...payload, items: [{ productId: env.E2E_PRODUCT_ID, quantity: 2 }] } });
    expect(changed.status()).toBe(409);
    for (const step of ["reserve", "pick", "load"]) {
      const response = await admin.post(`/api/admin/warehouse/orders/${order.id}/${step}`, { data: { warehouseId: env.E2E_WAREHOUSE_ID, idempotencyKey: randomUUID(), ...(step === "load" ? { driverId: env.E2E_DRIVER_ID } : {}) } });
      expect(response.status(), `${step}: ${await response.text()}`).toBe(200);
    }
    const assigned = await admin.post("/api/driver/assign-shift", { data: { driverId: env.E2E_DRIVER_ID, orderIds: [order.id] } });
    expect(assigned.status(), await assigned.text()).toBe(201);
    const cashCollected = Number(order.finalPayableCod);
    const delivery = { orderId: order.id, cashCollected, idempotencyKey: randomUUID() };
    const unauthorized = await retailer.post("/api/driver/confirm-delivery", { data: delivery });
    expect(unauthorized.status()).toBe(403);
    const wrongAmount = await driver.post("/api/driver/confirm-delivery", { data: { ...delivery, cashCollected: cashCollected + 1, idempotencyKey: randomUUID() } });
    expect(wrongAmount.status()).toBe(400);
    expect((await wrongAmount.json()).error.code).toBe("CASH_MUST_EQUAL_COD");
    const missing = await driver.post("/api/driver/confirm-delivery", { data: { ...delivery, orderId: "clq0000000000000000000999", idempotencyKey: randomUUID() } });
    expect(missing.status()).toBe(404);
    // This scenario requires a staging fixture where driver proof is not mandatory.
    // Proof-required production behavior is covered by signed-delivery-postgres.test.ts.
    const first = await driver.post("/api/driver/confirm-delivery", { data: delivery });
    expect(first.status(), await first.text()).toBe(200);
    expect((await first.json()).data.replayed).toBe(false);
    const repeated = await driver.post("/api/driver/confirm-delivery", { data: delivery });
    expect(repeated.status()).toBe(200);
    expect((await repeated.json()).data.replayed).toBe(true);
  } finally {
    await Promise.all([retailer.dispose(), admin.dispose(), driver.dispose()]);
  }
});
