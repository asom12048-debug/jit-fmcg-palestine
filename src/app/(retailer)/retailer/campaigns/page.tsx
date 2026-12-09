import Link from "next/link";
import { requireRole } from "@/lib/authorize";
import { prisma } from "@/lib/prisma";

export default async function CampaignsPage() {
  await requireRole(["RETAILER"]);
  const campaigns = await prisma.$queryRaw<{ id: string; title: string; description: string }[]>`SELECT "id", "title", "description" FROM "HasadCampaign" WHERE "enabled" AND "startsAt" <= CURRENT_TIMESTAMP AND "endsAt" > CURRENT_TIMESTAMP ORDER BY "startsAt" DESC, "id" LIMIT 50`;
  return <section className="card hasad-sheet"><h1>العروض المجدولة</h1><p>حملات المتجر الحالية. الأسعار الفعلية معروضة في الكتالوج.</p>{!campaigns.length && <p>ما في حملات نشطة الآن.</p>}{campaigns.map(campaign => <article key={campaign.id}><h2>{campaign.title}</h2><p>{campaign.description}</p></article>)}<Link href="/retailer/catalog">فتح الكتالوج</Link></section>;
}
