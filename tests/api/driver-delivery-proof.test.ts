import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { testRequest } from "../helpers/test-request";
import { GET, POST } from "../../src/app/api/driver/confirm-delivery/route";
import { GET as download } from "../../src/app/api/admin/warehouse/orders/[orderId]/delivery-signature/route";

const mocks = vi.hoisted(() => ({ role: "DRIVER", order: vi.fn(), stop: vi.fn(), confirm: vi.fn() }));
vi.mock("@/auth", () => ({ auth: async () => ({ user: { id: "driver-1", role: mocks.role } }) }));
vi.mock("@/lib/prisma", () => ({ prisma: { order: { findFirst: mocks.order }, deliveryStop: { findUnique: mocks.stop } } }));
vi.mock("@/lib/confirm-order-delivery", () => ({ confirmOrderDelivery: mocks.confirm }));
vi.mock("@/lib/security-audit", () => ({ securityAudit: vi.fn() }));

const url = () => testRequest("/api/driver/confirm-delivery", "orderId=order-1");
const post = (body: string) => POST(new Request(url(), { method: "POST", body }));
const signatureData = () => "data:image/png;base64," + Buffer.from(["89504e470d0a1a0a0000000d4948445200000001000000010804000000b51c0c02", "0000000b4944415478da6364f80f00010501012718e3660000000049454e44ae426082"].join(""), "hex").toString("base64");

beforeEach(() => {
  vi.resetAllMocks(); mocks.role = "DRIVER";
  mocks.order.mockResolvedValue({ id: "order-1" });
  mocks.stop.mockResolvedValue({ id: "stop-1", status: "DELIVERED", recipientName: "Test recipient", signatureData: signatureData() });
  mocks.confirm.mockResolvedValue({ orderId: "order-1", status: "DELIVERED_PAID", replayed: false });
});

describe("driver delivery proof API", () => {
  it("only discloses proof availability for the assigned open shift", async () => {
    expect(await (await GET(url())).json()).toMatchObject({ data: { supportsProof: true } });
    expect(mocks.order).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "order-1", status: "LOADED_ON_VEHICLE", shift: { driverId: "driver-1", status: "OPEN" } } }));
    mocks.order.mockResolvedValueOnce(null);
    expect((await GET(url())).status).toBe(404);
    expect(mocks.stop).toHaveBeenCalledTimes(1);
  });
  it("passes normalized proof and the original retry identifier to the shared transaction", async () => {
    const idempotencyKey = randomUUID();
    expect((await post(JSON.stringify({ orderId: "order-1", cashCollected: 50, idempotencyKey, proof: { recipientName: " Test recipient ", signatureData: signatureData() } }))).status).toBe(200);
    expect(mocks.confirm).toHaveBeenCalledWith(expect.objectContaining({ actorId: "driver-1", idempotencyKey, driverProof: { recipientName: "Test recipient", signatureData: signatureData() } }));
  });
  it("rejects malformed, mislabeled and oversized payloads before posting", async () => {
    expect((await post("{" )).status).toBe(400);
    expect((await post(JSON.stringify({ orderId: "order-1", cashCollected: 50, idempotencyKey: randomUUID(), proof: { recipientName: "Test recipient", signatureData: "data:image/png;base64,AA==" } }))).status).toBe(400);
    expect((await post("x".repeat(128_001))).status).toBe(413);
    expect(mocks.confirm).not.toHaveBeenCalled();
  });
  it("only lets administrators download completed PNG proof, without caching", async () => {
    const request = testRequest("/api/admin/warehouse/orders/order-1/delivery-signature");
    const context = { params: Promise.resolve({ orderId: "order-1" }) };
    expect((await download(request, context)).status).toBe(403);
    expect(mocks.stop).not.toHaveBeenCalled();
    mocks.role = "ADMIN";
    const response = await download(request, context);
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("content-type")).toBe("image/png");
    mocks.stop.mockResolvedValueOnce(null);
    expect((await download(request, context)).status).toBe(404);
  });
});
