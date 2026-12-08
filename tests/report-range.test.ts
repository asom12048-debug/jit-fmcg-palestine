import { describe, expect, it } from "vitest";
import { deliveryReportRange, validReportDate } from "@/lib/report-range";

describe("deliveryReportRange", () => {
  it("يحافظ على الفترة الصحيحة ويجعل النهاية حصرية في اليوم التالي", () => {
    const range = deliveryReportRange("2026-12-01", "2026-12-05", "2026-12-08");
    expect(range.startDate).toBe("2026-12-01");
    expect(range.endDate).toBe("2026-12-05");
    expect(range.endExclusive.toISOString()).toContain("2026-12-05T22:00:00.000Z");
  });

  it("يمنع نهاية تسبق البداية ويستخدم التاريخ البديل للقيم غير الصالحة", () => {
    expect(deliveryReportRange("2026-12-05", "2026-12-01", "2026-12-08").endDate).toBe("2026-12-05");
    expect(deliveryReportRange("bad", null, "2026-12-08").startDate).toBe("2026-12-08");
    expect(validReportDate("2026-02-28")).toBe(true);
    expect(validReportDate("2026-02-30")).toBe(false);
    expect(validReportDate("not-a-date")).toBe(false);
  });
});
