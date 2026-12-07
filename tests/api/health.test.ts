import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ queryRaw: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: { $queryRaw: mocks.queryRaw } }));
import { GET } from "@/app/api/health/route";

const livenessRequest = () => new Request("data:text/plain,health?mode=live");
const readinessRequest = () => new Request("data:text/plain,health");

describe("GET /api/health", () => {
  beforeEach(() => mocks.queryRaw.mockReset());
  it("يعيد liveness دون استعلام قاعدة البيانات", async () => {
    const response = await GET(livenessRequest());
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(body).toMatchObject({ ok: true, data: { status: "ok", check: "liveness" } });
    expect(mocks.queryRaw).not.toHaveBeenCalled();
  });
  it("يعيد readiness 200 عندما تكون قاعدة البيانات متاحة", async () => {
    mocks.queryRaw.mockResolvedValue([{ health: 1 }]);
    const response = await GET(readinessRequest());
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(body).toMatchObject({ ok: true, data: { status: "ok", check: "readiness", database: "ok" } });
  });
  it("يعيد readiness 503 عندما تفشل قاعدة البيانات", async () => {
    mocks.queryRaw.mockImplementationOnce(() => {
      throw new Error("database unavailable");
    });
    const response = await GET(readinessRequest());
    const body = await response.json();
    expect(response.status).toBe(503);
    expect(body).toMatchObject({ ok: false, error: { code: "SERVICE_NOT_READY", details: { check: "readiness", database: "unavailable" } } });
  });
});
