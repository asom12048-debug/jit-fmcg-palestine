import { prisma } from "@/lib/prisma";
import { D, nis } from "@/lib/money";
import { MIN_REWARD_UNLOCK, unlockedReward } from "@/lib/reward-unlock";
import { RewardUnlockForm } from "./reward-unlock-form";

export async function RetailerRewardPanel({ ownerId }: { ownerId: string }) {
  const store = await prisma.retailerStore.findUnique({ where: { ownerId }, select: { id: true, isActive: true, cashbackBalance: true } });
  if (!store?.isActive) return null;
  const unlocked = await unlockedReward(store.id);
  const pending = store.cashbackBalance.sub(unlocked);
  const progress = Math.max(0, Math.min(MIN_REWARD_UNLOCK, pending.toNumber()));
  return <section className="card hasad-sheet" aria-labelledby="purchase-credit">
    <h2 id="purchase-credit">مكافآت المتجر</h2>
    <label htmlFor="reward-unlock-progress">التقدم نحو التحويل: {nis(pending)} من {nis(D(MIN_REWARD_UNLOCK))}</label>
    <div><progress id="reward-unlock-progress" className="hasad-meter" max={MIN_REWARD_UNLOCK} value={progress} /></div>
    <dl className="hasad-wallet-grid"><div><dt>مكافآت مثبتة لم تُحوّل</dt><dd>{nis(pending)}</dd></div><div><dt>رصيد شراء متاح</dt><dd>{nis(unlocked)}</dd></div><div><dt>الحد الأدنى للتحويل</dt><dd>{nis(D(MIN_REWARD_UNLOCK))}</dd></div></dl>
    <p>الرصيد للشراء داخل التطبيق، مش للسحب النقدي.</p>
    <RewardUnlockForm canUnlock={pending.gte(MIN_REWARD_UNLOCK)} requestId={crypto.randomUUID()} />
  </section>;
}
