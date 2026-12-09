"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { buildCartLines, buildOrderItems, calculateCartTotals, MAX_CART_QUANTITY, parseCart, serializeCart, setCartQuantity, type CartState } from "@/lib/cart";
import "./purchase-cart.css";

type Product = { id: string; name: string; unitSize: string; wholesalePrice: string; netPrice: string; cashbackPercentage: string };
type Insights = { wallet: string; remainingDailySpend: string };
const cartKey = "jit-retailer-cart";
const ils = new Intl.NumberFormat("ar-PS", { style: "currency", currency: "ILS" });
const money = (value: number) => ils.format(value);

export function PurchaseCart({ products, scope }: { products: Product[]; scope: string }) {
  const [cart, setCart] = useState<CartState | null>(null);
  const [insights, setInsights] = useState<Insights | null>(null);
  const [redeem, setRedeem] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [orderId, setOrderId] = useState<string | null>(null);
  const locked = useRef(false);
  const attempt = useRef<{ signature: string; key: string } | null>(null);
  const attemptKey = `hasad-checkout-attempt:${scope}`;

  useEffect(() => {
    try { setCart(parseCart(localStorage.getItem(cartKey))); }
    catch { setError("تعذر قراءة السلة من هذا المتصفح."); }
    function sync(event: StorageEvent) { if (event.key === cartKey || event.key === null) setCart(parseCart(event.newValue)); }
    window.addEventListener("storage", sync);
    const controller = new AbortController();
    fetch("/api/retailer/insights", { cache: "no-store", signal: controller.signal }).then(async response => {
      const body = await response.json();
      if (!response.ok || !body.ok) throw new Error("insights");
      setInsights(body.data);
    }).catch(() => { if (!controller.signal.aborted) setError("تعذر تحميل رصيد الشراء وحد الإنفاق. حدّث الصفحة قبل إرسال الطلب."); });
    return () => { controller.abort(); window.removeEventListener("storage", sync); };
  }, []);

  const lines = buildCartLines(products, cart ?? {});
  const unavailable = Object.keys(cart ?? {}).filter(id => !products.some(product => product.id === id));
  const { subtotal, total, savings, cashback } = calculateCartTotals(lines);
  const wallet = Math.max(0, Number(insights?.wallet ?? 0));
  const useCredit = redeem && wallet > 0;
  const credit = useCredit ? Math.min(wallet, total) : 0;
  const payable = Math.round((total - credit + Number.EPSILON) * 100) / 100;
  const overLimit = insights !== null && payable > Number(insights.remainingDailySpend);

  function save(next: CartState) {
    try { localStorage.setItem(cartKey, serializeCart(next)); setCart(next); return true; }
    catch { setError("تعذر حفظ السلة في هذا المتصفح."); return false; }
  }

  async function submit() {
    if (locked.current || !lines.length || unavailable.length || !insights || overLimit) return;
    locked.current = true;
    setBusy(true);
    setError("");
    try {
      const items = buildOrderItems(Object.fromEntries(lines.map(line => [line.id, line.quantity]))).sort((a, b) => a.productId.localeCompare(b.productId));
      const signature = JSON.stringify({ items, redeemCashback: useCredit });
      let saved: { signature: string; key: string } | null = null;
      try { saved = JSON.parse(sessionStorage.getItem(attemptKey) ?? "null"); } catch { /* Keep the in-memory attempt. */ }
      const previous = attempt.current ?? saved;
      const idempotencyKey = previous?.signature === signature && typeof previous.key === "string" ? previous.key : crypto.randomUUID();
      attempt.current = { signature, key: idempotencyKey };
      try { sessionStorage.setItem(attemptKey, JSON.stringify(attempt.current)); } catch { /* Same-page retries still reuse the key. */ }
      const response = await fetch("/api/orders", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ items, redeemCashback: useCredit, idempotencyKey }) });
      const body = await response.json();
      if (!response.ok || !body.ok) { setError(body.error?.message ?? "تعذر تأكيد الطلب. حاول مرة أخرى بنفس السلة."); return; }
      if (typeof body.data?.order?.id !== "string") throw new Error("missing order id");
      setOrderId(body.data.order.id);
      const current = parseCart(localStorage.getItem(cartKey));
      if (serializeCart(current) === serializeCart(cart ?? {})) save({});
      attempt.current = null;
      try { sessionStorage.removeItem(attemptKey); } catch { /* The order is already confirmed. */ }
    } catch { setError("تعذر التحقق من نتيجة الإرسال. أعد المحاولة بنفس السلة للتحقق من الطلب."); }
    finally { locked.current = false; setBusy(false); }
  }

  return <section className="card hasad-sheet hasad-purchase" aria-labelledby="purchase-title">
    <div className="section-header"><div><p className="eyebrow">مراجعة قبل الإرسال</p><h1 id="purchase-title">طلب التوريد</h1></div><Link href="/retailer/catalog">متابعة التسوق</Link></div>
    {orderId ? <div role="status"><strong>تم تأكيد الطلب.</strong> <Link href={`/retailer/orders/${encodeURIComponent(orderId)}`}>عرض تفاصيل الطلب</Link></div> : <>
      {error && <p className="inline-alert danger" role="alert">{error}</p>}
      {cart === null ? !error && <p role="status">جارٍ تحميل السلة…</p> : <>
        {unavailable.length > 0 && <div className="inline-alert warning"><p>في السلة {unavailable.length} صنف غير متاح حاليًا.</p><button type="button" className="btn btn-secondary" disabled={busy} onClick={() => save(Object.fromEntries(lines.map(line => [line.id, line.quantity])))}>إزالة الأصناف غير المتاحة</button></div>}
        {!lines.length ? <p>سلة الطلب فارغة. اختَر الأصناف من الكتالوج.</p> : <>
          <section className="hasad-cart-step" aria-labelledby="cart-quantities"><h2 id="cart-quantities">الأصناف والكميات</h2>
            <ul className="hasad-cart-lines">{lines.map(line => <li key={line.id} className="hasad-cart-line">
              <div><h3>{line.name}</h3><p>{line.unitSize} · <bdi>{money(Number(line.netPrice))}</bdi> للوحدة</p></div>
              <div className="hasad-cart-quantity"><button type="button" className="btn btn-secondary" disabled={busy || line.quantity <= 1} aria-label={`إنقاص كمية ${line.name}`} onClick={() => save(setCartQuantity(cart, line.id, line.quantity - 1))}>−</button><output aria-label={`كمية ${line.name}`}>{line.quantity}</output><button type="button" className="btn btn-secondary" disabled={busy || line.quantity >= MAX_CART_QUANTITY} aria-label={`زيادة كمية ${line.name}`} onClick={() => save(setCartQuantity(cart, line.id, line.quantity + 1))}>+</button></div>
              <strong><bdi>{money(Number(line.netPrice) * line.quantity)}</bdi></strong><button type="button" className="btn btn-secondary" disabled={busy} aria-label={`إزالة ${line.name}`} onClick={() => save(setCartQuantity(cart, line.id, 0))}>إزالة</button>
            </li>)}</ul>
          </section>
          <section className="hasad-cart-step" aria-labelledby="cart-summary"><h2 id="cart-summary">ملخّص الطلب</h2>
            <div className="hasad-cart-footer"><div className="hasad-cart-credit"><label><input type="checkbox" checked={useCredit} disabled={!wallet || busy} onChange={event => setRedeem(event.target.checked)} /> استخدام رصيد الشراء</label><p>الرصيد المتاح: {insights ? money(wallet) : "غير متاح"}</p><Link href="/retailer/rewards">عرض محفظة المكافآت</Link></div>
            <dl className="hasad-cart-totals"><dt>قبل الخصم</dt><dd>{money(subtotal)}</dd><dt>التوفير</dt><dd>{money(savings)}</dd><dt>الإجمالي بعد الخصم</dt><dd>{money(total)}</dd><dt>رصيد مستخدم</dt><dd>{money(credit)}</dd><dt>مكافآت متوقعة</dt><dd>{money(cashback)}</dd><dt className="hasad-cart-payable">المبلغ المتوقع عند التسليم</dt><dd className="hasad-cart-payable">{money(payable)}</dd></dl></div>
            {overLimit && <p role="alert">المبلغ المتوقع عند التسليم يتجاوز حد الإنفاق المتبقي اليوم.</p>}
            <p id="cart-confirm-help">الخادم يتحقق من الأسعار والرصيد والحد اليومي وقت التأكيد.</p>
          </section>
          <button className="btn btn-primary hasad-cart-submit" type="button" aria-describedby="cart-confirm-help" disabled={busy || !insights || overLimit || unavailable.length > 0} onClick={() => void submit()}>{busy ? "جارٍ تأكيد الطلب…" : "تأكيد الطلب"}</button>
        </>}
      </>}
    </>}
  </section>;
}
