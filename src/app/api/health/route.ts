import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const SERVICE = "jit-fmcg-palestine";
const HEALTH_QUERY_TIMEOUT_MS = 4_000;

function noStoreHeaders() {
  return {
    "cache-control": "no-store, no-cache, must-revalidate, proxy-revalidate",
    pragma: "no-cache",
    expires: "0",
  };
}

function timeoutAfter(milliseconds: number) {
  return new Promise<never>((_, reject) => {
    const timer = setTimeout(() => reject(new Error("HEALTH_QUERY_TIMEOUT")), milliseconds);
    timer.unref?.();
  });
}

export async function GET(request: Request) {
  const startedAt = performance.now();
  const url = new URL(request.url);
  const mode = url.searchParams.get("mode") ?? "ready";

  if (mode === "live") {
    return Response.json(
      {
        status: "ok",
        service: SERVICE,
        check: "liveness",
        uptimeSeconds: Math.floor(process.uptime()),
        timestamp: new Date().toISOString(),
      },
      { status: 200, headers: noStoreHeaders() },
    );
  }

  try {
    await Promise.race([
      prisma.$queryRaw`SELECT 1 AS health`,
      timeoutAfter(HEALTH_QUERY_TIMEOUT_MS),
    ]);

    return Response.json(
      {
        status: "ok",
        service: SERVICE,
        check: "readiness",
        database: "ok",
        uptimeSeconds: Math.floor(process.uptime()),
        responseTimeMs: Math.round(performance.now() - startedAt),
        timestamp: new Date().toISOString(),
      },
      { status: 200, headers: noStoreHeaders() },
    );
  } catch (error) {
    console.error("Readiness check failed", error instanceof Error ? error.message : "UNKNOWN_ERROR");
    return Response.json(
      {
        status: "error",
        service: SERVICE,
        check: "readiness",
        database: "unavailable",
        uptimeSeconds: Math.floor(process.uptime()),
        responseTimeMs: Math.round(performance.now() - startedAt),
        timestamp: new Date().toISOString(),
      },
      { status: 503, headers: noStoreHeaders() },
    );
  }
}
