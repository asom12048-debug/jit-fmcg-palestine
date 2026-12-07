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

function readinessTimeout(milliseconds: number) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const promise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("HEALTH_QUERY_TIMEOUT")), milliseconds);
    timer.unref?.();
  });

  return {
    promise,
    clear: () => {
      if (timer) clearTimeout(timer);
    },
  };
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

  const timeout = readinessTimeout(HEALTH_QUERY_TIMEOUT_MS);

  try {
    await Promise.race([
      prisma.$queryRaw`SELECT 1 AS health`,
      timeout.promise,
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
  } finally {
    timeout.clear();
  }
}
