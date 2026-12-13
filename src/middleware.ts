import { NextResponse } from "next/server";
import NextAuth from "next-auth";
import { authConfig } from "@/auth.config";

const { auth } = NextAuth(authConfig);

const PUBLIC = ["/login", "/api/auth", "/api/products", "/products", "/_next", "/favicon.ico", "/robots.txt", "/sitemap.xml", "/shell-e2e", "/catalog-e2e"];
const WINDOW_MS = 60_000;
const buckets = new Map<string, { count: number; resetAt: number }>();

function isPublic(pathname: string) {
  return PUBLIC.some((path) => pathname === path || pathname.startsWith(`${path}/`));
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
  return NextResponse.json(
    { error: "Too many requests" },
    { status: 429, headers: { "Retry-After": String(retryAfter), "Cache-Control": "no-store" } },
  );
}

function unauthorized(req: Request, pathname: string) {
  if (pathname.startsWith("/api/")) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }
  const login = new URL("/login", req.url);
  login.searchParams.set("callbackUrl", pathname);
  return NextResponse.redirect(login);
}

export default auth((req) => {
  const pathname = req.nextUrl.pathname;
  const limited = rateLimit(req, pathname);
  if (limited) return limited;
  if (isPublic(pathname)) return NextResponse.next();
  if (!req.auth?.user) return unauthorized(req, pathname);
  return NextResponse.next();
});

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
