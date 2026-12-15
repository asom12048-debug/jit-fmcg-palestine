import type { NextAuthOptions } from "next-auth";

/**
 * Shared, provider-independent options for NextAuth v4.
 * The authoritative providers and callbacks live in src/auth.ts as authOptions.
 * Do not duplicate JWT/session callbacks here: doing so could bypass credential
 * version invalidation when authOptions is assembled.
 */
export const authConfig = {
  pages: { signIn: "/login" },
  session: { strategy: "jwt" },
} satisfies Pick<NextAuthOptions, "pages" | "session">;
