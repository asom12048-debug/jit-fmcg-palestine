function utcDate(value: FormDataEntryValue | null) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const parsed = new Date(`${value}:00.000Z`);
  if (!Number.isFinite(parsed.valueOf()) || parsed.toISOString().slice(0, 16) !== value) return null;
  return parsed;
}
export function parseHasadCampaign(data: FormData) {
  const title = String(data.get("title") ?? "").trim();
  const description = String(data.get("description") ?? "").trim();
  const startsAt = utcDate(data.get("startsAt"));
  const endsAt = utcDate(data.get("endsAt"));
  if (!title || title.length > 100 || !description || description.length > 500 || !startsAt || !endsAt || endsAt <= startsAt) return null;
  return { title, description, startsAt, endsAt };
}
export function campaignState(enabled: boolean, startsAt: Date, endsAt: Date, now: Date) {
  return !enabled ? "متوقفة" : now < startsAt ? "مجدولة" : now >= endsAt ? "منتهية" : "نشطة";
}
