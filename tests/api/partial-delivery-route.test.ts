import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { testRequest } from "../helpers/test-request";
import { HttpError } from "@/lib/authorize";

const mocks = vi.hoisted(() => ({
  role: "ADMIN" as "ADMIN" | "DRIVER" | "ACCOUNTANT",
  confirm: vi.fn(),
}));
vi.mock("@/auth", () => ({ authOptions: {} }));
vi.mock("next-auth", () => ({ getServerSession: async () => ({ user: { id: "admin-test", role: mocks.role } }) }));
vi.mock("@/lib/confirm-order-delivery", () => ({ confirmOrderDelivery: mocks.confirm }));
import { POST } from "../../src/app/api/admin/warehouse/orders/[orderId]/deliver/route";

const orderId = "clq0000000000000000000001";
const warehouseId = "clq0000000000000000000002";
const itemId = "clq0000000000000000000003";
const proof = "data:image/png;base64,AA==";
const context = { params: Promise.resolve({ orderId }) };
const base = {
  warehouseId,
  recipientName: "Test recipient",
  paymentMethod: "CASH",
  amountCollected: 20,
  signatureData: proof,
  proofImageData: proof,
  idempotencyKey: randomUUID(),
  items: [{ orderItemId: itemId, deliveredQuantity: 2, returnedQuantity: 1, damagedQuantity: 0 }],
};
function send(body: unknown) {
  return POST(new Request(testRequest(`/api/admin/warehouse/orders/${orderId}/deliver`), {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
  }), context);
}

describe("admin delivery API: partial delivery and returns contract", () => {
  beforeEach(() => { mocks.role = "ADMIN"; mocks.confirm.mockReset(); });

  it("forwards partial and returned quantities without silently rewriting them as a full delivery", async () => {
    mocks.confirm.mockRejectedValue(new HttpError(409, "FULL_DELIVERY_REQUIRED"));
    const response = await send(base);
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ ok: false, error: { code: "FULL_DELIVERY_REQUIRED" } });
    expect(mocks.confirm).toHaveBeenCalledOnce();
    expect(mocks.confirm).toHaveBeenCalledWith(expect.objectContaining({
      orderId, actorId: "admin-test", driverOnly: false, paymentMethod: "CASH", amount: 20,
      proof: expect.objectContaining({ warehouseId, items: base.items }),
    }));
  });

  it("passes damaged goods through to the service rather than silently treating them as delivered", async () => {
    mocks.confirm.mockRejectedValue(new HttpError(409, "FULL_DELIVERY_REQUIRED"));
    const response = await send({ ...base, items: [{ ...base.items[0], returnedQuantity: 0, damagedQuantity: 1 }] });
    expect(response.status).toBe(409);
    expect(mocks.confirm).toHaveBeenCalledWith(expect.objectContaining({
      proof: expect.objectContaining({ items: [{ orderItemId: itemId, deliveredQuantity: 2, returnedQuantity: 0, damagedQuantity: 1 }] }),
    }));
  });

  it("rejects duplicate order lines before invoking delivery service", async () => {
    const response = await send({ ...base, items: [base.items[0], base.items[0]] });
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ ok: false, error: { code: "DUPLICATE_ORDER_ITEM" } });
    expect(mocks.confirm).not.toHaveBeenCalled();
  });

  it("rejects negative returned or damaged quantities", async () => {
    for (const field of ["returnedQuantity", "damagedQuantity"] as const) {
      const response = await send({ ...base, items: [{ ...base.items[0], [field]: -1 }] });
      expect(response.status).toBe(400);
      expect(await response.json()).toMatchObject({ ok: false, error: { code: "VALIDATION_ERROR" } });
    }
    expect(mocks.confirm).not.toHaveBeenCalled();
  });

  it("rejects non-admin delivery requests before invoking the service", async () => {
    mocks.role = "DRIVER";
    const response = await send(base);
    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } });
    expect(mocks.confirm).not.toHaveBeenCalled();
  });
});
