import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it, vi } from "vitest";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Prisma, type UserRole } from "@/generated/prisma/client";
import { testRequest } from "../helpers/test-request";

const session = vi.hoisted(() => ({ id: "", role: "ADMIN" as UserRole }));
vi.mock("@/auth", () => ({ auth: async () => ({ user: session }) }));
vi.mock("@/lib/security-audit", () => ({ securityAudit: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: { $transaction: withSavepoint } }));
import { POST as receive } from "../../src/app/api/admin/warehouse/receipts/route";
import { POST as order } from "../../src/app/api/orders/route";
import { POST as reserve } from "../../src/app/api/admin/warehouse/orders/[orderId]/reserve/route";
import { POST as pick } from "../../src/app/api/admin/warehouse/orders/[orderId]/pick/route";
import { POST as load } from "../../src/app/api/admin/warehouse/orders/[orderId]/load/route";
import { POST as assign } from "../../src/app/api/driver/assign-shift/route";
import { POST as driverDeliver } from "../../src/app/api/driver/confirm-delivery/route";
import { POST as adminDeliver } from "../../src/app/api/admin/warehouse/orders/[orderId]/deliver/route";
import { POST as settle } from "../../src/app/api/accountant/zero-out-shift/route";
import { POST as payment } from "../../src/app/api/accountant/receivable-payments/route";

let fixture: Prisma.TransactionClient | undefined;
async function withSavepoint<T>(action: (tx: Prisma.TransactionClient) => Promise<T>) {
  const tx = fixture;
  if (!tx) throw new Error("Missing order journey fixture transaction");
  await tx.$executeRaw`SAVEPOINT journey_request`;
  try {
    const result = await action(tx);
    await tx.$executeRaw`RELEASE SAVEPOINT journey_request`;
    return result;
  } catch (error) {
    await tx.$executeRaw`ROLLBACK TO SAVEPOINT journey_request`;
    await tx.$executeRaw`RELEASE SAVEPOINT journey_request`;
    throw error;
  }
}

const enabled = process.env.RUN_DB_TESTS === "true";
const describeDb = enabled ? describe : describe.skip;
function testDatabase() {
  const url = new URL(process.env.DATABASE_URL ?? "");
  if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) || !/^\/[a-z0-9_]+_test$/i.test(url.pathname)) throw new Error("Use only a dedicated local PostgreSQL _test database");
  return url.href;
}
function request(path: string, body: unknown) {
  return new Request(testRequest(path), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
}
async function data<T>(response: Response, status: number): Promise<T> {
  const body = await response.json();
  expect(response.status, JSON.stringify(body)).toBe(status);
  expect(body.ok).toBe(true);
  return body.data as T;
}

describeDb("order journey: receiving to warehouse, driver and accounting", () => {
  const db = enabled ? new PrismaClient({ adapter: new PrismaPg({ connectionString: testDatabase() }) }) : undefined;
  afterAll(() => db?.$disconnect());
  it.each(["CASH", "CREDIT"] as const)("posts a full %s order once across all ledgers", async method => {
    const rollback = new Error("Discard isolated order journey data");
    try {
      await db!.$transaction(async tx => {
        fixture = tx;
        const tag = randomUUID();
        const user = (role: UserRole, suffix: string = role) => tx.user.create({ data: { role, name: suffix, email: `${suffix}-${tag}@test.invalid`, passwordHash: "fixture-only" } });
        const admin = await user("ADMIN"), driver = await user("DRIVER"), other = await user("DRIVER", "DRIVER-other"), accountant = await user("ACCOUNTANT"), retailer = await user("RETAILER");
        const as = (actor: { id: string; role: UserRole }) => Object.assign(session, { id: actor.id, role: actor.role });
        const store = await tx.retailerStore.create({ data: { ownerId: retailer.id, shopName: "Journey test", city: "Test", zone: "Test", creditLimit: 100 } });
        const supplier = await tx.supplier.create({ data: { name: "Journey supplier" } });
        const product = await tx.product.create({ data: { sku: tag, name: "Journey product", category: "Test", unitSize: "Carton", supplierId: supplier.id, wholesalePrice: 25, cashbackPercentage: 5 } });
        const warehouse = await tx.warehouse.create({ data: { code: tag, name: "Journey warehouse", city: "Test" } });
        const warehouseId = warehouse.id;
        const location = await tx.warehouseLocation.create({ data: { warehouseId, code: "RECV", name: "Receiving", type: "RECEIVING" } });
        as(admin);
        for (const lot of ["A", "B"]) {
          await data(await receive(request("/api/admin/warehouse/receipts", { warehouseId, supplierId: supplier.id, receivingLocationId: location.id, supplierDocumentNumber: `${tag}-${lot}`, idempotencyKey: randomUUID(), lines: [{ productId: product.id, lotNumber: lot, acceptedQuantity: 1, rejectedQuantity: 0, unitCost: 10 }] })), 201);
        }
        as(retailer);
        const checkout = { items: [{ productId: product.id, quantity: 2 }], redeemCashback: false, idempotencyKey: randomUUID() };
        const created = await data<{ order: { id: string; items: { id: string }[]; finalPayableCod: string } }>(await order(request("/api/orders", checkout)), 201);
        await data(await order(request("/api/orders", checkout)), 200);
        expect(created.order.finalPayableCod).toBe("50");
        const orderId = created.order.id;
        const context = { params: Promise.resolve({ orderId }) };
        const step = (name: string, extra = {}) => request(`/api/admin/warehouse/orders/${orderId}/${name}`, { warehouseId, idempotencyKey: randomUUID(), ...extra });
        as(admin);
        await data(await reserve(step("reserve"), context), 200);
        await data(await pick(step("pick"), context), 200);
        await data(await load(step("load", { driverId: driver.id }), context), 200);
        const assignTo = (driverId: string) => assign(request("/api/driver/assign-shift", { driverId, orderIds: [orderId] }));
        expect((await assignTo(other.id)).status).toBe(409);
        const { shiftId } = await data<{ shiftId: string }>(await assignTo(driver.id), 201);
        const key = randomUUID();
        const confirmCash = (cashCollected: number) => driverDeliver(request("/api/driver/confirm-delivery", { orderId, cashCollected, idempotencyKey: key }));
        as(other);
        expect((await confirmCash(50)).status).toBe(404);
        const proof = { warehouseId, recipientName: "Test recipient", paymentMethod: method, amountCollected: method === "CASH" ? 50 : 0, signatureData: "data:image/png;base64,AA==", proofImageData: "data:image/png;base64,AA==", idempotencyKey: key, items: [{ orderItemId: created.order.items[0].id, deliveredQuantity: 2, returnedQuantity: 0, damagedQuantity: 0 }] };
        const deliverWithProof = (body: unknown) => adminDeliver(request(`/api/admin/warehouse/orders/${orderId}/deliver`, body), context);
        as(admin);
        expect((await deliverWithProof({ ...proof, items: [{ ...proof.items[0], deliveredQuantity: 1, returnedQuantity: 1 }] })).status).toBe(409);
        expect((await tx.order.findUniqueOrThrow({ where: { id: orderId } })).status).toBe("LOADED_ON_VEHICLE");
        if (method === "CASH") {
          as(driver);
          expect((await confirmCash(49)).status).toBe(400);
          expect(await data(await confirmCash(50), 200)).toMatchObject({ replayed: false });
          expect(await data(await confirmCash(50), 200)).toMatchObject({ replayed: true });
        } else {
          expect(await data(await deliverWithProof(proof), 200)).toMatchObject({ replayed: false });
          expect(await data(await deliverWithProof(proof), 200)).toMatchObject({ replayed: true });
        }
        const stop = await tx.deliveryStop.findUniqueOrThrow({ where: { orderId }, include: { deliveredItems: true, run: true } });
        expect(stop).toMatchObject({ status: "DELIVERED", paymentMethod: method, run: { status: "CLOSED" }, deliveredItems: [{ loadedQuantity: 2, deliveredQuantity: 2 }] });
        expect((await tx.orderFulfillment.findUniqueOrThrow({ where: { orderId } })).status).toBe("DELIVERED");
        expect((await tx.order.findUniqueOrThrow({ where: { id: orderId } })).status).toBe(method === "CASH" ? "DELIVERED_PAID" : "DELIVERED_CREDIT");
        expect(await tx.stockBalance.count({ where: { warehouseId, productId: product.id, quantity: { not: 0 } } })).toBe(0);
        expect(await tx.stockMovement.count({ where: { referenceId: stop.id, type: "DELIVERY" } })).toBe(2);
        const cash = method === "CASH" ? 50 : 0;
        expect(await tx.cashTransaction.count({ where: { shiftId, type: "DELIVERY_COLLECTION" } })).toBe(method === "CASH" ? 1 : 0);
        expect((await tx.driverShift.findUniqueOrThrow({ where: { id: shiftId } })).currentCashInHand.eq(cash)).toBe(true);
        expect(await tx.cashbackLedger.count({ where: { orderId, type: "EARNED" } })).toBe(method === "CASH" ? 1 : 0);
        expect((await tx.retailerStore.findUniqueOrThrow({ where: { id: store.id } })).cashbackBalance.eq(method === "CASH" ? 2.5 : 0)).toBe(true);
        as(accountant);
        if (method === "CREDIT") {
          const receipt = { id: randomUUID(), orderId, amount: "50.00", method: "BANK_TRANSFER", reference: tag };
          await data(await payment(request("/api/accountant/receivable-payments", receipt)), 201);
          await data(await payment(request("/api/accountant/receivable-payments", receipt)), 200);
          const [balance] = await tx.$queryRaw<{ remaining: string; eligible: boolean }[]>`SELECT remaining::text, eligible FROM "AccountingReceivable" WHERE "id" = ${orderId}`;
          expect(balance).toEqual({ remaining: "0.00", eligible: true });
          const [audit] = await tx.$queryRaw<{ count: number }[]>`SELECT COUNT(*)::int AS count FROM "AccountingAudit" WHERE "action" = 'RECEIVABLE_PAYMENT' AND "resourceId" = ${orderId}`;
          expect(audit.count).toBe(1);
        }
        const settlement = { shiftId, cashHandedToAccountant: cash, idempotencyKey: randomUUID() };
        const close = (amount: number) => settle(request("/api/accountant/zero-out-shift", { ...settlement, cashHandedToAccountant: amount }));
        expect((await close(cash + 1)).status).toBe(409);
        expect(await data(await close(cash), 200)).toMatchObject({ replayed: false });
        expect(await data(await close(cash), 200)).toMatchObject({ replayed: true });
        expect((await close(cash + 1)).status).toBe(409);
        expect(await tx.cashTransaction.count({ where: { shiftId, type: "CASH_TO_ACCOUNTANT" } })).toBe(cash === 0 ? 0 : 1);
        const audit = await tx.$queryRaw<{ amount: string; beforeAmount: string; afterAmount: string }[]>`SELECT "amount"::text, "beforeAmount"::text, "afterAmount"::text FROM "AccountingAudit" WHERE "action" = 'SHIFT_SETTLED' AND "resourceId" = ${shiftId}`;
        expect(audit).toEqual([{ amount: cash.toFixed(2), beforeAmount: cash.toFixed(2), afterAmount: "0.00" }]);
        expect((await tx.driverShift.findUniqueOrThrow({ where: { id: shiftId } })).status).toBe("ZEROED_OUT");
        throw rollback;
      }, { isolationLevel: "Serializable", timeout: 25_000 });
    } catch (error) {
      if (error !== rollback) throw error;
    } finally {
      fixture = undefined;
      session.id = "";
    }
  }, 30_000);
});
