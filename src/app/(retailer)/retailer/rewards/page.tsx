import { requireRole } from "@/lib/authorize";
import { RetailerRewardPanel } from "@/components/retailer-reward-panel";

export default async function RewardsPage() {
  const session = await requireRole(["RETAILER"]);
  return <section aria-labelledby="hasad-rewards"><h1 id="hasad-rewards">محفظة المكافآت</h1><RetailerRewardPanel ownerId={session.user.id} /></section>;
}
