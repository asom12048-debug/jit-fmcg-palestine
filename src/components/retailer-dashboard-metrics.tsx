import { prisma } from "@/lib/prisma";
import { D, nis } from "@/lib/money";
import { unlockedReward } from "@/lib/reward-unlock";
import { BoxIcon, ChartIcon, ReceiptIcon, SparkIcon, TruckIcon } from "./ui/icons";
import "./retailer-dashboard-metrics.css";

export async function RetailerDashboardMetrics({ ownerId }: { ownerId: string }) {
  const store = await prisma.retailerStore.findUnique({ where: { ownerId }, select: { id: true, isActive: true, shopName: true, cashbackBalance: true } });
  if (!store?.isActive) return null;
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const [credit, monthOrders, pending, paid] = await Promise.all([
    unlockedReward(store.id),
    prisma.order.count({ where: { retailerId: store.id, createdAt: { gte: startOfMonth } } }),
    prisma.order.count({ where: { retailerId: store.id, status: "PENDING_PROCUREMENT" } }),
    prisma.order.aggregate({ where: { retailerId: store.id, status: "DELIVERED_PAID" }, _sum: { subtotalAmount: true } }),
  ]);
  const cards = [
    { label: "مشتريات الطلبات المسلّمة", value: nis(D(paid._sum.subtotalAmount ?? 0)), Icon: ChartIcon },
    { label: "مكافآت لم تُحوّل", value: nis(store.cashbackBalance.sub(credit)), Icon: SparkIcon },
    { label: "رصيد الشراء", value: nis(credit), Icon: BoxIcon },
    { label: "طلبات هذا الشهر", value: monthOrders, Icon: ReceiptIcon },
    { label: "طلبات بانتظار التوريد", value: pending, Icon: TruckIcon },
  ];
  return <section className="hasad-dashboard-metrics" aria-labelledby="account-metrics"><h2 id="account-metrics">ملخّص {store.shopName}</h2><dl>{cards.map(({ label, value, Icon }) => <div key={label}><dt><Icon aria-hidden="true" />{label}</dt><dd>{value}</dd></div>)}</dl></section>;
}
