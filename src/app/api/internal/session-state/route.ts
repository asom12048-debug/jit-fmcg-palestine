import { getToken } from "next-auth/jwt";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { matchesCredentialVersion } from "@/lib/auth-credential-version";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Called by edge middleware using the original session cookie. Never accept
// an identity or role supplied in request headers, query parameters or body.
export async function GET(request: NextRequest) {
  const requestId = crypto.randomUUID();
  const headers = { "cache-control": "private, no-store", "x-content-type-options": "nosniff", "x-request-id": requestId };
  // Use the same secret precedence as credentialVersion() in src/auth.ts.
  const credentialSecret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
  const jwtSecret = process.env.NEXTAUTH_SECRET || process.env.AUTH_SECRET;
  if (!credentialSecret || !jwtSecret) return new NextResponse(null, { status: 503, headers });
  try {
    const token = await getToken({ req: request, secret: jwtSecret });
    if (!token || typeof token.id !== "string" || typeof token.credentialVersion !== "string") {
      return new NextResponse(null, { status: 401, headers });
    }
    const account = await prisma.user.findUnique({ where: { id: token.id }, select: { passwordHash: true, role: true } });
    if (!account || !matchesCredentialVersion(token.credentialVersion, account.passwordHash, credentialSecret)) {
      return new NextResponse(null, { status: 401, headers });
    }
    return NextResponse.json({ role: account.role }, { headers });
  } catch {
    // A database outage must never turn a stale token into an authorized user.
    return new NextResponse(null, { status: 503, headers });
  }
}
