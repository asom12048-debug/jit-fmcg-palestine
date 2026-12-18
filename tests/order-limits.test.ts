import { describe, expect, it } from "vitest";
import { D } from "@/lib/money";
import { checkOrderFrequency, exceedsDailySpend } from "@/modules/orders/domain/order-limits";

const now = new Date("2026-01-01T12:00:00.000Z");
const baseline = { dailyCount: 0, dailyLimit: 5, lastOrderAt: null, cooldownMinutes: 10, now };

describe("orders domain limits", () => {
  it("rejects daily count at and above limit", () => {
    expect(checkOrderFrequency({ ...baseline, dailyCount: 5 })).toBe("DAILY_ORDER_LIMIT_REACHED");
    expect(checkOrderFrequency({ ...baseline, dailyCount: 6 })).toBe("DAILY_ORDER_LIMIT_REACHED");
  });
  it("allows count below limit", () => {
    expect(checkOrderFrequency({ ...baseline, dailyCount: 4 })).toBeNull();
  });
  it("rejects cooldown before boundary and allows exactly at boundary", () => {
    expect(checkOrderFrequency({ ...baseline, lastOrderAt: new Date(now.getTime() - 599_999) })).toBe("ORDER_COOLDOWN_ACTIVE");
    expect(checkOrderFrequency({ ...baseline, lastOrderAt: new Date(now.getTime() - 600_000) })).toBeNull();
  });
  it("prioritizes daily count limit over cooldown", () => {
    expect(checkOrderFrequency({ ...baseline, dailyCount: 5, lastOrderAt: now })).toBe("DAILY_ORDER_LIMIT_REACHED");
  });
  it("uses decimal arithmetic and permits exactly the maximum daily spend", () => {
    expect(exceedsDailySpend(D("0.10"), D("0.20"), D("0.30"))).toBe(false);
    expect(exceedsDailySpend(D("0.10"), D("0.21"), D("0.30"))).toBe(true);
  });
});
