import NextAuth from "next-auth";
import { NextResponse, type NextRequest } from "next/server";
import { authConfig } from "./src/auth.config";
const { auth } = NextAuth(authConfig);
const roleHome = (role?: string) => role === "DRIVER" ? "/driver" : role === "RETAILER" ? "/retailer" : "/admin";
type AuthenticatedRequest = NextRequest & { auth: { user?: { role?: string } } | null };

export default auth((req: AuthenticatedRequest) => {
  const p=req.nextUrl.pathname, role=req.auth?.user?.role;
  if (p === "/login") return req.auth ? NextResponse.redirect(new URL(roleHome(role), req.url)) : NextResponse.next();
  if (!req.auth) { const u=new URL("/login", req.url); u.searchParams.set("callbackUrl", p); return NextResponse.redirect(u); }
  const allowed = p.startsWith("/admin") ? ["ADMIN","ACCOUNTANT"].includes(role!) : p.startsWith("/driver") ? role === "DRIVER" : p.startsWith("/retailer") ? role === "RETAILER" : true;
  return allowed ? NextResponse.next() : NextResponse.redirect(new URL("/unauthorized", req.url));
});
export const config={matcher:["/login","/admin/:path*","/driver/:path*","/retailer/:path*","/api/admin/:path*","/api/driver/:path*","/api/accountant/:path*","/api/orders/:path*"]};
