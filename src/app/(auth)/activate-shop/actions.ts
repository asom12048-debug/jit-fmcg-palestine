"use server";

import { createHash } from "node:crypto";
import { hash } from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { retailerPassword } from "@/lib/retailer-phone";

export async function activateFieldShop(email: string, temporary: string, password: string) {
 if (typeof email !== "string" || !/^shop-[a-f0-9-]{36}@retailer\.invalid$/.test(email) || typeof temporary !== "string" || !/^[A-Za-z0-9_-]{32}$/.test(temporary) || !retailerPassword.safeParse(password).success || temporary === password) return false;
 const digest = createHash("sha256").update(temporary).digest("hex");
 try {
  const [candidate] = await prisma.$queryRaw<{ id: string }[]>`SELECT u."id" FROM "User" u JOIN "RetailerStore" s ON s."ownerId" = u."id" JOIN "ShopFieldEnrollment" e ON e."storeId" = s."id" WHERE u."email" = ${email} AND u."role" = 'RETAILER' AND e."activationDigest" = ${digest} AND e."activationExpires" > NOW() AND e."activatedAt" IS NULL`;
  if (!candidate) return false;
  const passwordHash = await hash(password, 12);
  return await prisma.$transaction(async tx => {
   await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${candidate.id} FOR UPDATE`;
   return await tx.$executeRaw`UPDATE "User" u SET "passwordHash" = ${passwordHash}, "updatedAt" = NOW() WHERE u."id" = ${candidate.id} AND u."role" = 'RETAILER' AND EXISTS (SELECT 1 FROM "RetailerStore" s JOIN "ShopFieldEnrollment" e ON e."storeId" = s."id" WHERE s."ownerId" = u."id" AND e."activationDigest" = ${digest} AND e."activationExpires" > NOW() AND e."activatedAt" IS NULL)` === 1;
  });
 } catch { return false; }
}
