import { prisma } from "@/lib/prisma";
import { nis } from "@/lib/money";
import { MIN_REWARD_UNLOCK, unlockedReward } from "@/lib/reward-unlock";
import { RewardUnlockForm } from "./reward-unlock-form";
export async function RetailerRewardPanel({ ownerId }: { ownerId: string }) {
  const store = await prisma.retailerStore.findUnique({ where: { ownerId }, select: { id: true, isActive: true, cashbackBalance: true } });
  if (!store?.isActive) return null;
  const unlocked = await unlockedReward(store.id);
  const pending = store.cashbackBalance.sub(unlocked);
  return <section className="card" aria-labelledby="purchase-credit"><h2 id="purchase-credit">مكافآت المتجر</h2><p>مكافآت مثبتة لم تُحوّل: {nis(pending)} · متاح للشراء: {nis(unlocked)}</p><p>تقدر تحوّل المكافآت المثبتة لما قيمتها توصل {MIN_REWARD_UNLOCK} شيكل. الرصيد للشراء داخل التطبيق، مش للسحب النقدي.</p><RewardUnlockForm canUnlock={pending.gte(MIN_REWARD_UNLOCK)} requestId={crypto.randomUUID()} /></section>;
}
