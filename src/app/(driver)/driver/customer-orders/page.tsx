import { currentFieldAgent } from "@/lib/shop-field-agents";
import { prisma } from "@/lib/prisma";
import { nis } from "@/lib/money";
import { formatDate, orderStatusLabel, statusTone } from "@/lib/presentation";
import { CustomerOrdersRefresh } from "./refresh";

export default async function CustomerOrdersPage() {
 const agent = await currentFieldAgent();
 if (!agent) return <section className="card"><h1>طلبات عملائي</h1><p>هذه المساحة تتطلب صلاحية المندوب.</p></section>;
 const rows = await prisma.$queryRaw<{ id:string; shopName:string; status:string; createdAt:Date; amount:string; city:string; zone:string; address:string|null; deliveryDriverId:string|null }[]>`
 SELECT o."id", s."shopName", o."status"::text AS status, o."createdAt", o."finalPayableCod"::text AS amount, s."city", s."zone", s."address", d."driverId" AS "deliveryDriverId"
 FROM "Order" o JOIN "RetailerStore" s ON s."id" = o."retailerId"
 LEFT JOIN "DriverShift" d ON d."id" = o."shiftId"
 WHERE EXISTS (SELECT 1 FROM "ShopFieldEnrollment" e JOIN "ShopFieldAgent" a ON a."userId" = e."agentId" AND a."enabled" WHERE e."storeId" = s."id" AND e."agentId" = ${agent})
 ORDER BY o."createdAt" DESC, o."id" DESC LIMIT 100`;
 return <section className="admin-list-page"><CustomerOrdersRefresh/><h1>طلبات عملائي</h1><p>آخر 100 طلب من المحلات التي سجّلتها. يتم تحديث القائمة تلقائيًا. تنفيذ التسليم والتحصيل يتطلب تعيين الطلب لوردية السائق وفق إجراءات المستودع.</p>{rows.length === 0 && <p className="card">لا توجد طلبات حتى الآن.</p>}{rows.map(row => <article className="card" key={row.id}><h2>{row.shopName}</h2><p><bdi>{row.id}</bdi> · {formatDate(row.createdAt)}</p><p>{[row.city,row.zone,row.address].filter(Boolean).join("، ")}</p><p><span className={`badge ${statusTone(row.status)}`}>{orderStatusLabel(row.status)}</span> · <bdi>{nis(row.amount)}</bdi></p><p>{row.deliveryDriverId === agent ? "معيّن لورديتك" : row.deliveryDriverId ? "معيّن للتوزيع بواسطة سائق آخر" : "بانتظار التعيين للتوزيع"}</p></article>)}</section>;
}
