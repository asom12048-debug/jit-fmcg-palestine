import { describe, expect, it } from "vitest";
import { chartWidths, summarizeShopChart } from "../src/lib/field-shop-chart";

describe("shop activation charts", () => {
 it("uses totals for the overview and one shared scale across shop groups", () => {
  const rows = [{ activated: 3n, pending: 1n }, { activated: 1n, pending: 1n }, { activated: 0n, pending: 0n }];
  const stats = summarizeShopChart(rows);
  expect(stats).toEqual({ activated: 4n, pending: 2n, total: 6n, largest: 4n });
  expect(chartWidths(rows[0], stats.largest)).toEqual({ activated: 75, pending: 25 });
  expect(chartWidths(rows[1], stats.largest)).toEqual({ activated: 25, pending: 25 });
  expect(chartWidths(stats, stats.total)).toEqual({ activated: 66.66, pending: 33.34 });
 });
 it("handles empty data and zero counts without division by zero", () => {
  expect(summarizeShopChart([])).toEqual({ activated: 0n, pending: 0n, total: 0n, largest: 0n });
  expect(chartWidths({ activated: 0n, pending: 0n }, 0n)).toEqual({ activated: 0, pending: 0 });
 });
});
