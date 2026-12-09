import { prisma } from "@/lib/prisma";
import { D, nis } from "@/lib/money";
import { MIN_REWARD_UNLOCK, unlockedReward } from "@/lib/reward-unlock";
import { RewardUnlockForm } from "./reward-unlock-form";
import "./retailer-reward-panel.css";

const formatProgress = new Intl.NumberFormat("ar-PS", { style: "percent", maximumFractionDigits: 0 });

export async function RetailerRewardPanel({ ownerId }: { ownerId: string }) {
  const store = await prisma.retailerStore.findUnique({ where: { ownerId }, select: { id: true, isActive: true, cashbackBalance: true } });
  if (!store?.isActive) return null;
  const unlocked = await unlockedReward(store.id);
  const pending = store.cashbackBalance.sub(unlocked);
  const progress = Math.max(0, Math.min(MIN_REWARD_UNLOCK, pending.toNumber()));
  const ratio = progress / MIN_REWARD_UNLOCK;
  const canUnlock = pending.gte(MIN_REWARD_UNLOCK);
  return <section className="card hasad-sheet hasad-rewards-panel" aria-labelledby="purchase-credit">
    <h2 id="purchase-credit">مكافآت المتجر</h2>
    <div className="hasad-rewards-overview">
      <div className="hasad-rewards-dial" aria-hidden="true" style={{ backgroundImage: `conic-gradient(#127449 ${ratio}turn, #e1ece5 ${ratio}turn)` }}><span>{formatProgress.format(ratio)}</span></div>
      <div>
        <h3 id="reward-unlock-progress">التقدم نحو التحويل</h3>
        <p role="progressbar" aria-labelledby="reward-unlock-progress" aria-valuemin={0} aria-valuemax={MIN_REWARD_UNLOCK} aria-valuenow={progress} aria-valuetext={`${nis(pending)} من ${nis(D(MIN_REWARD_UNLOCK))}`}><bdi>{nis(pending)}</bdi> من <bdi>{nis(D(MIN_REWARD_UNLOCK))}</bdi></p>
        <p>{canUnlock ? "مكافآتك جاهزة للتحويل إلى رصيد شراء." : "بتقدر تحوّل المكافآت لرصيد شراء لما توصل للحد الأدنى."}</p>
      </div>
    </div>
    <dl className="hasad-wallet-grid"><div><dt>رصيد شراء متاح</dt><dd>{nis(unlocked)}</dd></div><div><dt>مكافآت مثبتة لم تُحوّل</dt><dd>{nis(pending)}</dd></div><div><dt>الحد الأدنى للتحويل</dt><dd>{nis(D(MIN_REWARD_UNLOCK))}</dd></div></dl>
    <RewardUnlockForm canUnlock={canUnlock} requestId={crypto.randomUUID()} />
    <p>الرصيد للشراء داخل التطبيق، مش للسحب النقدي.</p>
  </section>;
}
