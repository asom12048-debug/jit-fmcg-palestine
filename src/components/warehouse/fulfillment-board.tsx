"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type OrderCard = { id: string; store: string; city: string; createdAt: string; status: string; fulfillmentStatus?: string; warehouseId?: string; items: { name: string; sku: string; quantity: number }[] };
type Warehouse = { id: string; name: string };

export function FulfillmentBoard({ orders, warehouses }: { orders: OrderCard[]; warehouses: Warehouse[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string>();
  const [messages, setMessages] = useState<Record<string, string>>({});
  const [warehouseByOrder, setWarehouseByOrder] = useState<Record<string, string>>({});

  async function act(orderId: string, action: "reserve" | "pick") {
    const warehouseId = warehouseByOrder[orderId] || orders.find(o => o.id === orderId)?.warehouseId || warehouses[0]?.id;
    if (!warehouseId) return setMessages(v => ({ ...v, [orderId]: "لا يوجد مستودع فعال." }));
    setBusy(orderId); setMessages(v => ({ ...v, [orderId]: "" }));
    const response = await fetch(`/api/admin/warehouse/orders/${orderId}/${action}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ warehouseId, idempotencyKey: crypto.randomUUID() }) });
    const result = await response.json(); setBusy(undefined);
    if (!response.ok) {
      const message = result.error === "INSUFFICIENT_STOCK" ? `المخزون غير كافٍ للصنف ${result.productName || "المطلوب"}.` : result.error === "INVALID_STATE" ? "حالة الطلب لا تسمح بهذه العملية." : "تعذر تنفيذ العملية. راجع المخزون والحالة.";
      return setMessages(v => ({ ...v, [orderId]: message }));
    }
    setMessages(v => ({ ...v, [orderId]: action === "reserve" ? "تم حجز المخزون بنجاح." : "تم تجهيز الطلب ونقل الكميات إلى منطقة الجاهز." }));
    router.refresh();
  }

  return <div className="fulfillment-board">{orders.map(order => {
    const reserved = order.fulfillmentStatus === "RESERVED" || order.fulfillmentStatus === "PICKING";
    const picked = order.fulfillmentStatus === "PICKED";
    return <article className="fulfillment-card" key={order.id}>
      <header><div><span className="badge badge-info">طلب {order.id.slice(-8)}</span><h3>{order.store}</h3><small>{order.city} · {new Date(order.createdAt).toLocaleString("ar")}</small></div><span className={picked ? "badge badge-success" : reserved ? "badge badge-warning" : "badge"}>{picked ? "جاهز للتحميل" : reserved ? "محجوز" : "بانتظار الحجز"}</span></header>
      <div className="fulfillment-items">{order.items.map(item => <div key={item.sku}><span><strong>{item.name}</strong><small>{item.sku}</small></span><b>{item.quantity.toLocaleString("ar")}</b></div>)}</div>
      {!reserved && !picked && <div><label>مستودع التنفيذ</label><select value={warehouseByOrder[order.id] || warehouses[0]?.id || ""} onChange={e => setWarehouseByOrder(v => ({ ...v, [order.id]: e.target.value }))}>{warehouses.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}</select></div>}
      <footer>{!reserved && !picked && <button className="btn btn-primary" disabled={busy === order.id} onClick={() => act(order.id, "reserve")}>حجز المخزون</button>}{reserved && <button className="btn btn-primary" disabled={busy === order.id} onClick={() => act(order.id, "pick")}>تأكيد تجهيز الطلب</button>}{picked && <span className="badge badge-success">✓ مكتمل وجاهز للتحميل</span>}<span className="form-message" aria-live="polite">{messages[order.id]}</span></footer>
    </article>;
  })}{orders.length === 0 && <div className="empty-state"><h3>لا توجد طلبات للتجهيز</h3><p>ستظهر الطلبات الجديدة هنا فور إنشائها.</p></div>}</div>;
}
