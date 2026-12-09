import { describe, expect, it } from "vitest";
import { campaignState, parseHasadCampaign } from "../src/lib/hasad-campaign-input";

const start = "2026-12-10T08:00";
const end = "2026-12-10T10:00";
function form(startsAt: string, endsAt: string) {
  const data = new FormData();
  data.set("title", "  عرض  "); data.set("description", "حملة تجريبية");
  data.set("startsAt", startsAt); data.set("endsAt", endsAt);
  return data;
}
describe("Hasad campaign schedule", () => {
  it("interprets explicit UTC form values", () => {
    const input = parseHasadCampaign(form(start,end));
    expect(input?.title).toBe("عرض");
    expect(input?.startsAt.toISOString()).toBe(`${start}:00.000Z`);
  });
  it("rejects reversed, zero-duration and invalid dates", () => {
    expect(parseHasadCampaign(form(end,start))).toBeNull();
    expect(parseHasadCampaign(form(start,start))).toBeNull();
    expect(parseHasadCampaign(form("2026-02-30T08:00",end))).toBeNull();
  });
  it("includes the start and excludes the end", () => {
    const first = new Date(`${start}Z`); const last = new Date(`${end}Z`);
    expect(campaignState(true,first,last,new Date(first.valueOf()-1))).toBe("مجدولة");
    expect(campaignState(true,first,last,first)).toBe("نشطة");
    expect(campaignState(true,first,last,last)).toBe("منتهية");
    expect(campaignState(false,first,last,first)).toBe("متوقفة");
  });
});
