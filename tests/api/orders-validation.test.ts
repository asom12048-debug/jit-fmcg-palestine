import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireRole: vi.fn(),
  transaction: vi.fn(),
}));

vi.mock("@/lib/authorize", () => ({
  requireRole: mocks.requireRole,
  apiError(error: unknown) {
    const status = error instanceof Error && error.name === "ZodError" ? 400 : 500;
    return Response.json({ error: error instanceof Error ? error.message : "ERROR" }, { status });
  },
  HttpError: class HttpError extends Error {
    constructor(public status: number, message: string) {
      super(message);
    }
  },
}));

vi.mock("@/lib/prisma", () => ({
  prisma: { $transaction: mocks.transaction },
}));

import { POST } from "@/app/api/orders/route";

describe("POST /api/orders validation", () => {
  beforeEach(() => {
    mocks.requireRole.mockReset();
    mocks.transaction.mockReset();
    mocks.requireRole.mockResolvedValue({
      user: { id: "retailer-user", role: "RETAILER" },
    });
  });

  it("يرفض سلة فارغة قبل بدء transaction", async () => {
    const request = new Request("http://localhost/api/orders", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ items: [], redeemCashback: false }),
    });

    const response = await POST(request);
    expect(response.status).toBe(400);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("يرفض كمية صفرية", async () => {
    const request = new Request("http://localhost/api/orders", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        items: [{ productId: "p1", quantity: 0 }],
        redeemCashback: false,
      }),
    });

    const response = await POST(request);
    expect(response.status).toBe(400);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
});
