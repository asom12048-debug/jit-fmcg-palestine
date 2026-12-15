import { getServerSession } from "next-auth";
import type { NextAuthOptions } from "next-auth";

/**
 * NextAuth v4 server-side session entry point.
 * Kept separate from the active v5 integration until the dependency lockfile,
 * credentials provider, middleware and route handler are migrated together.
 */
export async function getV4ServerSession(options: NextAuthOptions) {
  return getServerSession(options);
}
