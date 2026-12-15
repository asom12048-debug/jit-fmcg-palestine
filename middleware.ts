import { getToken } from "next-auth/jwt";
import { NextResponse, type NextRequest } from "next/server";

function apiAuthError(req: NextRequest, status: 401 | 403, code: "UNAUTHORIZED" | "FORBIDDEN") {
  const incoming = req.headers.get("x-request-id")?.trim();
  const requestId = incoming && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(incoming) ? incoming : crypto.randomUUID();
  return NextResponse.json({ ok: false, error: { code, message: status === 401 ? "يلزم تسجيل الدخول للوصول إلى هذه العملية." : "لا تملك الصلاحية اللازمة لتنفيذ هذه العملية." }, requestId }, { status, headers: { "x-request-id": requestId, "cache-control": "no-store", "content-type": "application/json; charset=utf-8" } });
}

export default async function middleware(req: NextRequest) {
  const path = req.nextUrl.pathname;
  const isApi = path.startsWith("/api/");
  const secret = process.env.NEXTAUTH_SECRET || process.env.AUTH_SECRET;
  if (!secret) return NextResponse.json({ error: "Authentication unavailable" }, { status: 503, headers: { "cache-control": "no-store" } });
  const token = await getToken({ req, secret });
  const role = token?.role;
  if (!token || typeof token.id !== "string" || typeof token.credentialVersion !== "string") {
    if (isApi) return apiAuthError(req, 401, "UNAUTHORIZED");
    const url = new URL("/login", req.url);
    url.searchParams.set("callbackUrl", path);
    return NextResponse.redirect(url);
  }
  const within = (root: string) => path === root || path.startsWith(`${root}/`);
  if (within("/admin") && role === "ACCOUNTANT") return NextResponse.redirect(new URL("/accounting", req.url));
  const allowed = within("/admin") || within("/api/admin") ? role === "ADMIN"
    : within("/accounting") || within("/api/accountant") ? role === "ACCOUNTANT" || role === "ADMIN"
    : within("/driver") || within("/api/driver") ? role === "DRIVER"
    : within("/retailer") || within("/api/retailer") ? role === "RETAILER"
    : within("/api/orders") ? role === "ADMIN" || role === "RETAILER"
    : false;
  if (allowed) return NextResponse.next();
  return isApi ? apiAuthError(req, 403, "FORBIDDEN") : NextResponse.redirect(new URL("/unauthorized", req.url));
}

export const config = { matcher: ["/admin/:path*", "/accounting/:path*", "/driver/:path*", "/retailer/:path*", "/api/admin/:path*", "/api/driver/:path*", "/api/accountant/:path*", "/api/retailer/:path*", "/api/orders/:path*"] };
