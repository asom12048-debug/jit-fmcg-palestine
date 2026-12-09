import { createHmac } from "node:crypto";
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { compare } from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { normalizeRetailerPhone } from "@/lib/retailer-phone";
import { authConfig } from "@/auth.config";

function credentialVersion(storedBcrypt: string) {
  const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
  if (!secret) throw new Error("Missing authentication secret");
  return createHmac("sha256", secret).update("hasad:credential-version:v1\0").update(storedBcrypt).digest("hex");
}

const email = z.string().email();
const credentialsSchema = z.object({ email: z.string().trim().min(1).max(254), password: z.string().min(6).max(1024) });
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
      if (!account || token.credentialVersion !== credentialVersion(account.passwordHash)) return null;
      token.role = account.role;
      return token;
    },
  },
  providers: [Credentials({ credentials: { email: {}, password: {} }, async authorize(raw) {
    const parsed = credentialsSchema.safeParse(raw); if (!parsed.success) return null;
    const identifier = parsed.data.email.toLowerCase();
    const phone = normalizeRetailerPhone(identifier);
    const alias = /^shop-[a-f0-9-]{36}@retailer\.invalid$/.test(identifier);
    const select = { id: true, name: true, email: true, passwordHash: true, role: true } as const;
    let user;
    if (phone) {
      const [account] = await prisma.$queryRaw<{ userId: string }[]>`SELECT "userId" FROM "RetailerPhoneAccount" WHERE "phone" = ${phone}`;
      user = account ? await prisma.user.findUnique({ where: { id: account.userId }, select }) : null;
      if (user?.role !== "RETAILER") return null;
    } else if (alias) {
      const [account] = await prisma.$queryRaw<{ id: string }[]>`SELECT u."id" FROM "User" u JOIN "RetailerStore" s ON s."ownerId" = u."id" JOIN "ShopFieldEnrollment" e ON e."storeId" = s."id" WHERE u."email" = ${identifier} AND u."role" = 'RETAILER' AND e."activatedAt" IS NOT NULL`;
      user = account ? await prisma.user.findUnique({ where: { id: account.id }, select }) : null;
      if (user?.role !== "RETAILER") return null;
    } else {
      if (!email.safeParse(identifier).success || identifier.endsWith("@retailer.invalid")) return null;
      user = await prisma.user.findUnique({ where: { email: identifier }, select });
    }
    if (!user || !(await compare(parsed.data.password, user.passwordHash))) return null;
    return { id: user.id, name: user.name, email: phone || alias ? undefined : user.email, role: user.role, credentialVersion: credentialVersion(user.passwordHash) };
  } })]
});
