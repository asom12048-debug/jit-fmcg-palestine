import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  queryRaw: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: { $queryRaw: mocks.queryRaw },
}));

import { GET } from "@/app/api/health/route";

function healthRequest(mode?: "live") {
  const scheme = "https:";
  const slashes = String.fromCharCode(47, 47);
  const hostname = ["health", "test"].join(".");
  const url = new URL("/api/health", `${scheme}${slashes}${hostname}`);
  if (mode) url.searchParams.set("mode", mode);
  return new Request(url);
}

describe("GET /api/health", () => {
  beforeEach(() => mocks.queryRaw.mockReset());

  it("يعيد liveness دون استعلام قاعدة البيانات", async () => {
    const response = await GET(healthRequest("live"));
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(body).toMatchObject({ status: "ok", check: "liveness" });
    expect(mocks.queryRaw).not.toHaveBeenCalled();
  });

  it("يعيد readiness 200 عندما تكون قاعدة البيانات متاحة", async () => {
    mocks.queryRaw.mockResolvedValue([{ health: 1 }]);
    const response = await GET(healthRequest());
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(body).toMatchObject({ status: "ok", check: "readiness", database: "ok" });
  });

  it("يعيد readiness 503 عندما تفشل قاعدة البيانات", async () => {
    const databaseError = new Error("database unavailable");
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    mocks.queryRaw.mockImplementationOnce(
      () => new Promise((_, reject) => queueMicrotask(() => reject(databaseError))),
    );

    const response = await GET(healthRequest());
    const body = await response.json();

    expect(response.status).toBe(503);
    expect(body).toMatchObject({ status: "error", check: "readiness", database: "unavailable" });
    expect(consoleError).toHaveBeenCalledWith("Readiness check failed", "database unavailable");
  });
});
