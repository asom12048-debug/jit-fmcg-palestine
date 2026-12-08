"use client";

import { useEffect, useState } from "react";
import { RetailerStore } from "./retailer-store";

const FALLBACK_INSIGHTS = {
  wallet: "0",
  streak: 0,
  todayOrders: 0,
  dailyOrderLimit: 0,
  todaySpend: "0",
  maxDailySpend: "0",
  remainingDailySpend: "0",
  recommendations: [],
  message: "الكتالوج متاح، لكن تعذر تحميل مؤشرات المتجر مؤقتًا.",
};

/**
 * Keeps the product catalog usable when the optional insights request fails.
 * Order creation and product requests are never retried or rewritten.
 */
export function ResilientRetailerStore() {
  const [ready, setReady] = useState(false);
  const [insightsUnavailable, setInsightsUnavailable] = useState(false);

  useEffect(() => {
    const originalFetch = window.fetch.bind(window);
    window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const response = await originalFetch(input, init);
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      if (!url.includes("/api/retailer/insights") || response.ok) return response;

      setInsightsUnavailable(true);
      return new Response(JSON.stringify({ ok: true, data: FALLBACK_INSIGHTS, requestId: response.headers.get("x-request-id") ?? "insights-fallback" }), {
        status: 200,
        headers: { "content-type": "application/json", "x-jit-degraded": "retailer-insights" },
      });
    };
    setReady(true);
    return () => { window.fetch = originalFetch; };
  }, []);

  if (!ready) return null;
  return <>
    {insightsUnavailable && <div className="inline-alert warning" role="alert">
      تعذر تحميل مؤشرات المتجر مؤقتًا. يمكنك متابعة تصفح المنتجات وإدارة السلة، ثم إعادة المحاولة لاحقًا.
    </div>}
    <RetailerStore />
  </>;
}
