"use client";
import { useActionState } from "react";
import { correctAdminShopOrder } from "@/app/(admin)/admin/field-shops/[id]/orders/[orderId]/actions";

export function AdminOrderCorrectionForm({ storeId, orderId, version, notes, items }: { storeId: string; orderId: string; version: string; notes: string; items: { id: string; name: string; sku: string; quantity: number }[] }) {
 const [status, action, pending] = useActionState(correctAdminShopOrder.bind(null, storeId, orderId, version), "");
 return <form action={action} className="card shop-ops-fields"><h2>تصحيح كميات الطلب وملاحظاته</h2><p>الأسعار والخصومات المسجّلة وقت الطلب ما بتتغيّر.</p>
  <fieldset className="shop-ops-fields" disabled={pending}><legend>الكميات الحالية</legend>{items.map(item => <label key={item.id}>{item.name} <bdi>{item.sku}</bdi><input name={`qty:${item.id}`} type="number" min={1} max={999} step={1} defaultValue={item.quantity} required /></label>)}</fieldset>
  <label>ملاحظات الطلب<textarea name="notes" maxLength={500} defaultValue={notes} disabled={pending} /></label><label>سبب التصحيح<textarea name="reason" minLength={5} maxLength={300} required disabled={pending} /></label>
  <button className="btn btn-primary" type="submit" disabled={pending}>حفظ التصحيح</button><p role="status">{status}</p>
 </form>;
}
