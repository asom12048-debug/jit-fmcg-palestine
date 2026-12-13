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
  const secondary = [
    { label: "مشتريات مسلّمة", value: nis(D(paid._sum.subtotalAmount ?? 0)), active: D(paid._sum.subtotalAmount ?? 0).gt(0), Icon: ChartIcon },
    { label: "مكافآت لم تُحوَّل", value: nis(store.cashbackBalance.sub(credit)), active: store.cashbackBalance.sub(credit).gt(0), Icon: SparkIcon },
    { label: "طلبات الشهر", value: monthOrders, active: monthOrders > 0, Icon: ReceiptIcon },
  ].filter(card => card.active);
  const cards = [
    { label: "رصيد الشراء", value: nis(credit), Icon: BoxIcon, primary: true },
    { label: "قيد التوريد", value: pending, Icon: TruckIcon, primary: true },
    ...secondary.map(card => ({ ...card, primary: false })),
  ];
  return <section className="hasad-dashboard-metrics" aria-labelledby="account-metrics"><div className="metrics-heading"><div><p className="eyebrow">حالة الحساب</p><h2 id="account-metrics">ملخّص {store.shopName}</h2></div><small>تظهر المؤشرات الإضافية عند وجود نشاط فعلي.</small></div><dl>{cards.map(({ label, value, Icon, primary }) => <div key={label} data-primary={primary}><dt><Icon aria-hidden="true" />{label}</dt><dd>{value}</dd></div>)}</dl></section>;
}
