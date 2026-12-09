import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { compare } from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { authConfig } from "@/auth.config";
import { digestResetValue } from "@/lib/password-reset-policy";

const credentialsSchema = z.object({ email: z.string().email(), password: z.string().min(6) });
export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  callbacks: {
    ...authConfig.callbacks,
    async jwt({ token, user }) {
      if (user) {
        if (!("credentialVersion" in user) || typeof user.credentialVersion !== "string") return null;
        token.id = user.id;
        token.role = user.role;
        token.credentialVersion = user.credentialVersion;
      }
      if (typeof token.id !== "string" || typeof token.credentialVersion !== "string") return null;
      const account = await prisma.user.findUnique({ where: { id: token.id }, select: { passwordHash: true, role: true } });
      if (!account || token.credentialVersion !== digestResetValue(account.passwordHash)) return null;
      token.role = account.role;
      return token;
    },
  },
  providers: [Credentials({ credentials: { email: {}, password: {} }, async authorize(raw) {
    const parsed = credentialsSchema.safeParse(raw); if (!parsed.success) return null;
    const user = await prisma.user.findUnique({ where: { email: parsed.data.email.toLowerCase() } });
    if (!user || !(await compare(parsed.data.password, user.passwordHash))) return null;
    return { id: user.id, name: user.name, email: user.email, role: user.role, credentialVersion: digestResetValue(user.passwordHash) };
  } })]
});
