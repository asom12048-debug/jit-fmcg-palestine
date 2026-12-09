import { requireRole } from "@/lib/authorize";
import { prisma } from "@/lib/prisma";
import { addHasadCampaign, setHasadCampaignEnabled } from "@/lib/hasad-account-actions";
import { campaignState } from "@/lib/hasad-campaign-input";

export default async function ManageCampaigns({ searchParams }: { searchParams: Promise<{error?: string}> }) {
  await requireRole(["ADMIN"]);
  const { error } = await searchParams;
  const rows = await prisma.$queryRaw<{ id: string; title: string; startsAt: Date; endsAt: Date; enabled: boolean }[]>`SELECT "id", "title", "startsAt", "endsAt", "enabled" FROM "HasadCampaign" ORDER BY "startsAt" DESC, "id" LIMIT 100`;
  const now = new Date();
  return <section className="card hasad-sheet"><h1>إدارة الحملات المجدولة</h1><p>الحملة تظهر تلقائيًا خلال الفترة المحددة ولا تغيّر سعر أي صنف.</p>{error === "schedule" && <p role="alert">تحقّق من العنوان والوصف، وأن وقت الانتهاء بعد البداية.</p>}<form action={addHasadCampaign}><label>العنوان<input name="title" required maxLength={100} /></label><label>الوصف<textarea name="description" required maxLength={500} /></label><label>البداية (UTC)<input name="startsAt" type="datetime-local" required /></label><label>النهاية (UTC)<input name="endsAt" type="datetime-local" required /></label><button type="submit" className="btn btn-primary">جدولة الحملة</button></form><h2>الحملات</h2>{!rows.length && <p>ما في حملات مسجّلة.</p>}<ul>{rows.map(row => <li key={row.id}><p>{row.title} · {campaignState(row.enabled,row.startsAt,row.endsAt,now)}</p><p><bdi>{row.startsAt.toISOString().slice(0,16)} UTC</bdi> إلى <bdi>{row.endsAt.toISOString().slice(0,16)} UTC</bdi></p><form action={setHasadCampaignEnabled}><input type="hidden" name="id" value={row.id} /><button type="submit" name="enabled" value={String(!row.enabled)} className="btn btn-secondary">{row.enabled ? "إيقاف" : "تفعيل"}</button></form></li>)}</ul></section>;
}
