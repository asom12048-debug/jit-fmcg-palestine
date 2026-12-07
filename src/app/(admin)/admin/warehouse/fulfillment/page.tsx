import { FulfillmentBoard } from "@/components/warehouse/fulfillment-board";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function FulfillmentPage() {
  const [orders, warehouses] = await Promise.all([
    prisma.order.findMany({ where: { status: { in: ["PENDING_PROCUREMENT", "LOADED_ON_VEHICLE"] } }, include: { retailer: true, items: { include: { product: true } }, fulfillment: true }, orderBy: { createdAt: "asc" }, take: 100 }),
    prisma.warehouse.findMany({ where: { status: "ACTIVE" }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  const cards = orders.filter(o => o.fulfillment?.status !== "CANCELLED").map(o => ({ id: o.id, store: o.retailer.shopName, city: `${o.retailer.city} - ${o.retailer.zone}`, createdAt: o.createdAt.toISOString(), status: o.status, fulfillmentStatus: o.fulfillment?.status, warehouseId: o.fulfillment?.warehouseId, items: o.items.map(i => ({ name: i.product.name, sku: i.product.sku, quantity: i.quantity })) }));
  return <main className="warehouse-page"><div className="section-header"><div><p className="eyebrow">تنفيذ الطلبات</p><h2>حجز وتجهيز الطلبات</h2><p>احجز الكمية من أقدم دفعة صالحة، ثم حوّلها إلى مخزون مجهز وجاهز للتحميل.</p></div></div><FulfillmentBoard orders={cards} warehouses={warehouses} /></main>;
}
