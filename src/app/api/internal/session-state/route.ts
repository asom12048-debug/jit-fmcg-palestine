import { getToken } from "next-auth/jwt";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { matchesCredentialVersion } from "@/lib/auth-credential-version";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const noStore = { "cache-control": "private, no-store", "x-content-type-options": "nosniff" };

// Called by edge middleware using the original session cookie. Never accept
// an identity or role supplied in request headers, query parameters or body.
export async function GET(request: NextRequest) {
  const secret = process.env.NEXTAUTH_SECRET || process.env.AUTH_SECRET;
  if (!secret) return new NextResponse(null, { status: 503, headers: noStore });
  try {
    const token = await getToken({ req: request, secret });
    if (!token || typeof token.id !== "string" || typeof token.credentialVersion !== "string") {
      return new NextResponse(null, { status: 401, headers: noStore });
    }
    const account = await prisma.user.findUnique({ where: { id: token.id }, select: { passwordHash: true, role: true } });
    if (!account || !matchesCredentialVersion(token.credentialVersion, account.passwordHash)) {
      return new NextResponse(null, { status: 401, headers: noStore });
    }
    return NextResponse.json({ role: account.role }, { headers: noStore });
  } catch {
    // A database outage must never turn a stale token into an authorized user.
    return new NextResponse(null, { status: 503, headers: noStore });
  }
}
