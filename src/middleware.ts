import { NextResponse, type NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";

const PUBLIC = ["/login", "/api/auth", "/api/public-product-media", "/products", "/_next", "/favicon.ico", "/robots.txt", "/sitemap.xml"];
const E2E_ONLY_PUBLIC = ["/shell-e2e", "/catalog-e2e", "/api/products"];
const WINDOW_MS = 60_000;
const buckets = new Map<string, { count: number; resetAt: number }>();

function matchesPath(pathname: string, paths: string[]) {
  return paths.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}
function isPublic(pathname: string) {
  if (matchesPath(pathname, PUBLIC)) return true;
  return process.env.PLAYWRIGHT_E2E === "1" && matchesPath(pathname, E2E_ONLY_PUBLIC);
}
function clientKey(req: Request) {
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || req.headers.get("x-real-ip") || "unknown";
}
function rateLimit(req: Request, pathname: string) {
  const isAuth = pathname.startsWith("/api/auth/");
  const isMutation = pathname.startsWith("/api/") && !["GET", "HEAD", "OPTIONS"].includes(req.method);
  if (!isAuth && !isMutation) return null;
  const limit = isAuth ? 20 : 120;
  const now = Date.now();
  const key = `${clientKey(req)}:${isAuth ? "auth" : "mutation"}`;
  const current = buckets.get(key);
  const bucket = !current || current.resetAt <= now ? { count: 0, resetAt: now + WINDOW_MS } : current;
  bucket.count += 1;
  buckets.set(key, bucket);
  if (bucket.count <= limit) return null;
  const retryAfter = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
  return NextResponse.json({ error: "Too many requests" }, { status: 429, headers: { "Retry-After": String(retryAfter), "Cache-Control": "no-store" } });
}
function unauthorized(req: Request, pathname: string) {
  if (pathname.startsWith("/api/")) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: { "Cache-Control": "no-store" } });
  const login = new URL("/login", req.url);
  login.searchParams.set("callbackUrl", pathname);
  return NextResponse.redirect(login);
}
export default async function middleware(req: NextRequest) {
  const pathname = req.nextUrl.pathname;
  const limited = rateLimit(req, pathname);
  if (limited) return limited;
  // The Node.js verifier must be reachable without recursively invoking this
  // middleware. The verifier authenticates its own JWT and never trusts headers.
  if (pathname === "/api/internal/session-state") return NextResponse.next();
  if (isPublic(pathname)) return NextResponse.next();
  const secret = process.env.NEXTAUTH_SECRET || process.env.AUTH_SECRET;
  if (!secret) return NextResponse.json({ error: "Authentication unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  const token = await getToken({ req, secret });
  if (!token || typeof token.id !== "string" || typeof token.credentialVersion !== "string") return unauthorized(req, pathname);

  try {
    const response = await fetch(new URL("/api/internal/session-state", req.url), {
      method: "GET",
      headers: { cookie: req.headers.get("cookie") ?? "" },
      cache: "no-store",
      redirect: "manual",
      signal: AbortSignal.timeout(5000),
    });
    if (response.status === 401) return unauthorized(req, pathname);
    if (!response.ok) throw new Error("Session verifier unavailable");
    const state: unknown = await response.json();
    if (!state || typeof state !== "object" || !("role" in state) || !["ADMIN", "ACCOUNTANT", "DRIVER", "RETAILER"].includes(String(state.role))) {
      throw new Error("Invalid session verifier response");
    }
  } catch {
    return NextResponse.json({ error: "Authentication unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
  return NextResponse.next();
}
export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
