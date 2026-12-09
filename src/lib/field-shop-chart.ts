export type ShopChartCounts = { activated: bigint; pending: bigint };

export function chartWidths({ activated, pending }: ShopChartCounts, scale: bigint) {
 if (scale <= 0n) return { activated: 0, pending: 0 };
 // Round the cumulative endpoints downward so the segments never overflow.
 const activeEnd = Number(activated * 10_000n / scale);
 const totalEnd = Number((activated + pending) * 10_000n / scale);
 return { activated: activeEnd / 100, pending: (totalEnd - activeEnd) / 100 };
}

export function summarizeShopChart(rows: readonly ShopChartCounts[]) {
 let activated = 0n, pending = 0n, largest = 0n;
 for (const row of rows) {
  activated += row.activated;
  pending += row.pending;
  const total = row.activated + row.pending;
  if (total > largest) largest = total;
 }
 return { activated, pending, total: activated + pending, largest };
}
