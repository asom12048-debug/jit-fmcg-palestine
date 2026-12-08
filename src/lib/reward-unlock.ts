import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { D } from "@/lib/money";

export const MIN_REWARD_UNLOCK = 100;
type Db = Pick<Prisma.TransactionClient, "$queryRaw">;
export async function unlockedReward(retailerId: string, db: Db = prisma) {
  const [row] = await db.$queryRaw<{ amount: Prisma.Decimal }[]>`SELECT "amount" FROM "RetailerRewardUnlock" WHERE "retailerId" = ${retailerId}`;
  return D(row?.amount ?? 0);
}
