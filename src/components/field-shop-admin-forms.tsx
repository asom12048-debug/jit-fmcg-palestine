"use client";
import { useActionState } from "react";
import { changeFieldGrant, reviewShopBonus } from "@/app/(admin)/admin/shop-enrollment/actions";

export function FieldShopGrantForm() {
 const [status, action, pending] = useActionState(changeFieldGrant, "");
 return <form action={action} className="card catalog-editor"><h2>صلاحية إضافة المحلات</h2><label>بريد حساب السائق<input name="email" type="email" dir="ltr" maxLength={254} required /></label><label>الإجراء<select name="mode"><option value="grant">تفعيل صلاحية المندوب</option><option value="revoke">إيقاف صلاحية المندوب</option></select></label><button type="submit" className="btn btn-primary" disabled={pending}>حفظ الصلاحية</button><p role="status">{status}</p></form>;
}
export function FieldShopBonusForm({ id, mode }: { id: string; mode: "approve" | "paid" }) {
 const [status, action, pending] = useActionState(reviewShopBonus, "");
 return <form action={action} className="catalog-editor"><input type="hidden" name="storeId" value={id} /><input type="hidden" name="mode" value={mode} />{mode === "approve" ? <label>مبلغ البونص بالشيكل<input type="number" min="0.01" max="99999999.99" step="0.01" name="amount" required /></label> : <label>مرجع كشف الراتب بعد الصرف<input name="payrollRef" maxLength={80} required /></label>}<button className="btn btn-secondary" disabled={pending}>{mode === "approve" ? "اعتماد البونص" : "تسجيل الصرف"}</button><p role="status">{status}</p></form>;
}
