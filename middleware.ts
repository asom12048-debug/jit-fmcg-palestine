import NextAuth from "next-auth";
import { NextResponse, type NextRequest } from "next/server";
import { authConfig } from "@/auth.config";

const { auth } = NextAuth(authConfig);
const roleHome = (role?: string) => role === "DRIVER" ? "/driver" : role === "RETAILER" ? "/retailer" : "/admin";
type AuthenticatedRequest = NextRequest & { auth: { user?: { role?: string } } | null };

function apiAuthError(req: NextRequest, status: 401 | 403, code: "UNAUTHORIZED" | "FORBIDDEN") {
  const incoming = req.headers.get("x-request-id")?.trim();
  const requestId = incoming && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(incoming) ? incoming : crypto.randomUUID();
  return NextResponse.json({ ok: false, error: { code, message: status === 401 ? "يلزم تسجيل الدخول للوصول إلى هذه العملية." : "لا تملك الصلاحية اللازمة لتنفيذ هذه العملية." }, requestId }, { status, headers: { "x-request-id": requestId, "cache-control": "no-store", "content-type": "application/json; charset=utf-8" } });
}

export default auth((req: AuthenticatedRequest) => {
  const path = req.nextUrl.pathname;
  const role = req.auth?.user?.role;
  const isApi = path.startsWith("/api/");
  if (path === "/login") return req.auth ? NextResponse.redirect(new URL(roleHome(role), req.url)) : NextResponse.next();
  if (!req.auth) {
    if (isApi) return apiAuthError(req, 401, "UNAUTHORIZED");
    const url = new URL("/login", req.url);
    url.searchParams.set("callbackUrl", path);
    return NextResponse.redirect(url);
  }
  const allowed = path.startsWith("/admin") || path.startsWith("/api/admin")
    ? ["ADMIN", "ACCOUNTANT"].includes(role!)
    : path.startsWith("/api/accountant") ? role === "ACCOUNTANT" || role === "ADMIN"
    : path.startsWith("/driver") || path.startsWith("/api/driver") ? role === "DRIVER"
    : path.startsWith("/retailer") || path.startsWith("/api/retailer") ? role === "RETAILER"
    : true;
  if (allowed) return NextResponse.next();
  return isApi ? apiAuthError(req, 403, "FORBIDDEN") : NextResponse.redirect(new URL("/unauthorized", req.url));
});

export const config = { matcher: ["/login", "/admin/:path*", "/driver/:path*", "/retailer/:path*", "/api/admin/:path*", "/api/driver/:path*", "/api/accountant/:path*", "/api/retailer/:path*", "/api/orders/:path*"] };
