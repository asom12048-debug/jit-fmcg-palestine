import { describe, expect, it } from "vitest";
import { D, money, netPrice, nis, pct } from "@/lib/money";

describe("الحسابات المالية", () => {
  it("يحسب السعر الصافي لخصم كسري دون float", () => {
    expect(netPrice("100", "3.5").toFixed(2)).toBe("96.50");
  });

  it("يحسب الكاشباك من السعر الصافي", () => {
    expect(pct("96.50", "2").toDecimalPlaces(4).toFixed(4)).toBe("1.9300");
  });

  it("يقرب المبالغ إلى منزلتين", () => {
    expect(money("10.005").toFixed(2)).toBe("10.01");
  });

  it("ينسق الشيكل", () => {
    expect(nis(D("42.5"))).toBe("₪42.50");
  });
});
