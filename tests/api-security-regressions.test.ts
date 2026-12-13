import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { D } from "@/lib/money";
import { POST as deliver } from "../src/app/api/admin/warehouse/orders/[orderId]/deliver/route";
import { testRequest } from "./helpers/test-request";

const db = vi.hoisted(() => ({ order: vi.fn(), fulfillment: vi.fn(), stop: vi.fn(), cash: vi.fn(), query: vi.fn(), update: vi.fn() }));
vi.mock("@/auth", () => ({ auth: async () => ({ user: { id: "admin", role: "ADMIN" } }) }));
vi.mock("@/lib/prisma", () => ({ prisma: { $transaction: (fn: (tx: unknown) => unknown) => fn({ order: { findUnique: db.order, updateMany: db.update }, orderFulfillment: { findUnique: db.fulfillment }, deliveryStop: { findUnique: db.stop }, cashTransaction: { findUnique: db.cash }, $queryRaw: db.query }) } }));

const source = (path: string) => readFileSync(path, "utf8");
const line = { orderItemId: "line-1", deliveredQuantity: 1, returnedQuantity: 0, damagedQuantity: 0 };
const proof = { warehouseId: "warehouse-1", recipientName: "Test recipient", paymentMethod: "CREDIT", amountCollected: 0, signatureData: "data:image/png;base64,AA==", proofImageData: "data:image/png;base64,AA==", items: [line] };
async function rejectDelivery(overrides: Partial<typeof proof>, status: number, code: string) {
  const response = await deliver(new Request(testRequest("/api/admin/warehouse/orders/order-1/deliver"), { method: "POST", body: JSON.stringify({ ...proof, ...overrides, idempotencyKey: randomUUID() }) }), { params: Promise.resolve({ orderId: "order-1" }) });
  expect(response.status).toBe(status);
  expect(await response.json()).toMatchObject({ ok: false, error: { code } });
  expect(db.update).not.toHaveBeenCalled();
}

beforeEach(() => {
  vi.resetAllMocks();
  db.order.mockResolvedValue({ id: "order-1", shiftId: "shift-1", shift: { driverId: "driver-1", status: "OPEN" }, status: "LOADED_ON_VEHICLE", retailerId: "store-1", finalPayableCod: D(50), retailer: { creditLimit: D(100) } });
  db.fulfillment.mockResolvedValue({ warehouseId: "warehouse-1", status: "LOADED" });
  db.stop.mockResolvedValue({ run: { driverId: "driver-1", warehouseId: "warehouse-1" }, deliveredItems: [{ orderItemId: "line-1", loadedQuantity: 1 }] });
  db.cash.mockResolvedValue(null);
  db.query.mockResolvedValue([{ outstanding: D(60) }]);
});

describe("API security regressions", () => {
  it("scopes order idempotency replay to the authenticated retailer and original cashback intent", () => {
    const code = source("src/app/api/orders/route.ts");
    expect(code).toContain("existingIntent.retailerId !== store.id");
    expect(code).toContain("existingIntent.redeemCashbackRequested !== input.redeemCashback");
    expect(code).toContain("redeemCashbackRequested: input.redeemCashback");
    expect(code).toContain("IDEMPOTENCY_KEY_CONFLICT");
  });

  it("uses explicit order DTO allowlists and excludes internal fields", () => {
    const code = source("src/app/api/orders/route.ts");
    expect(code).toContain("satisfies Prisma.OrderSelect");
    expect(code).toContain("select: orderSelect");
    expect(code).not.toContain("include: { retailer: true");
    expect(code).not.toContain("return { ...order");
    expect(code).not.toContain('requireRole(["RETAILER", "ADMIN", "ACCOUNTANT"])');
  });

  it("rejects credit beyond the available limit", async () => { await rejectDelivery({}, 422, "CREDIT_LIMIT_EXCEEDED"); });

  it("rejects a mismatched warehouse before delivery and retains the load guard", async () => {
    expect(source("src/app/api/admin/warehouse/orders/[orderId]/load/route.ts")).toContain("warehouseId: input.warehouseId");
    await rejectDelivery({ warehouseId: "warehouse-2" }, 409, "DELIVERY_LINK_MISMATCH");
  });

  it("validates payment and rejects duplicate or extra delivery lines", async () => {
    await rejectDelivery({ amountCollected: 1 }, 400, "INVALID_COLLECTED_AMOUNT");
    db.stop.mockResolvedValueOnce({ run: { driverId: "driver-1", warehouseId: "warehouse-1" }, deliveredItems: [{ orderItemId: "line-1", loadedQuantity: 1 }, { orderItemId: "line-2", loadedQuantity: 1 }] });
    await rejectDelivery({ items: [line, line] }, 409, "FULL_DELIVERY_REQUIRED");
    await rejectDelivery({ items: [line, { ...line, orderItemId: "extra" }] }, 409, "FULL_DELIVERY_REQUIRED");
    await rejectDelivery({ items: [{ ...line, orderItemId: "wrong" }] }, 409, "FULL_DELIVERY_REQUIRED");
  });

  it("protects retailer APIs in middleware", () => { expect(source("middleware.ts")).toContain('"/api/retailer/:path*"'); });

  it("uses strict bounded schemas for high-risk mutations", () => {
    for (const path of ["src/app/api/driver/assign-shift/route.ts", "src/app/api/driver/atm-deposit/route.ts", "src/app/api/accountant/zero-out-shift/route.ts"]) expect(source(path)).toContain(".strict()");
    expect(source("src/app/api/driver/assign-shift/route.ts")).toContain(".max(100)");
    expect(source("src/app/api/driver/atm-deposit/route.ts")).toContain(".max(1_000_000)");
  });
});
