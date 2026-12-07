import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  queryRaw: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: { $queryRaw: mocks.queryRaw },
}));

import { GET } from "@/app/api/health/route";

describe("GET /api/health", () => {
  beforeEach(() => mocks.queryRaw.mockReset());

  it("يعيد liveness دون استعلام قاعدة البيانات", async () => {
    const response = await GET(new Request("http://localhost/api/health?mode=live"));
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(body).toMatchObject({ status: "ok", check: "liveness" });
    expect(mocks.queryRaw).not.toHaveBeenCalled();
  });

  it("يعيد readiness 200 عندما تكون قاعدة البيانات متاحة", async () => {
    mocks.queryRaw.mockResolvedValue([{ health: 1 }]);
    const response = await GET(new Request("http://localhost/api/health"));
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(body).toMatchObject({ status: "ok", check: "readiness", database: "ok" });
  });

  it("يعيد readiness 503 عندما تفشل قاعدة البيانات", async () => {
    mocks.queryRaw.mockRejectedValue(new Error("database unavailable"));
    const response = await GET(new Request("http://localhost/api/health"));
    const body = await response.json();
    expect(response.status).toBe(503);
    expect(body).toMatchObject({ status: "error", check: "readiness", database: "unavailable" });
  });
});
