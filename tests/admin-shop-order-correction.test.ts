import { describe, expect, it } from "vitest";
import { canCorrectOrder, priceCorrection } from "../src/lib/admin-order-correction";
import { D } from "../src/lib/money";

const eligible = { status: "PENDING_PROCUREMENT", shiftId: null, linked: false, redeemCashbackRequested: false, redeemedCashback: D(0) };
const item = { id: "line", quantity: 1, unitNetPrice: D("9.60"), unitWholesalePrice: D(12), cashbackPct: D("2.5") };
describe("order correction boundaries", () => {
 it("blocks corrections once fulfillment, shift or cashback is involved", () => {
  expect(canCorrectOrder(eligible)).toBe(true);
  for (const patch of [{ status: "DELIVERED_PAID" }, { linked: true }, { shiftId: "s" }, { redeemCashbackRequested: true }, { redeemedCashback: D(1) }]) expect(canCorrectOrder({ ...eligible, ...patch })).toBe(false);
 });
 it("reuses snapshotted unit prices to update totals", () => {
  const result = priceCorrection([item], new Map([[item.id, 3]]));
  expect(result?.finalPayableCod.toFixed(2)).toBe("28.80");
  expect(result?.totalDiscountSaved.toFixed(2)).toBe("7.20");
  expect(result?.lines[0].earnedCashbackAmount.toFixed(4)).toBe("0.7200");
 });
 it("rejects invalid and foreign line quantities", () => {
  expect(priceCorrection([item], new Map([["other", 3]]))).toBeNull();
  for (const quantity of [0, 1000, 1.5, NaN]) expect(priceCorrection([item], new Map([[item.id, quantity]]))).toBeNull();
 });
});
