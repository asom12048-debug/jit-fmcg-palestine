import { ResilientRetailerStore } from "@/components/resilient-retailer-store";
import { prisma } from "@/lib/prisma";
import { netPrice } from "@/lib/money";
import { requireRole } from "@/lib/authorize";
import "./wholesale-offers.css";

const money = new Intl.NumberFormat("ar-PS", { style: "currency", currency: "ILS" });

export default async function Page() {
  await requireRole(["RETAILER"]);
  const offers = await prisma.product.findMany({ where: { isActive: true, discountPercentage: { gt: 0 } }, orderBy: [{ discountPercentage: "desc" }, { id: "asc" }], take: 6, select: { id: true, name: true, brand: true, unitSize: true, wholesalePrice: true, discountPercentage: true } }).catch(() => []);
  return <><section className="wholesale-offers" aria-labelledby="wholesale-title"><div><span>حصاد للأعمال</span><h1 id="wholesale-title">توريد الجملة لمتجرك</h1><a href="#catalog-heading">تصفّح كتالوج الجملة</a></div>{offers.length > 0 && <div><h2>عروض الجملة</h2><ul>{offers.map((product) => <li key={product.id}><strong>{product.name}</strong><small>{[product.brand, product.unitSize].filter(Boolean).join(" · ")}</small><b>{money.format(Number(netPrice(product.wholesalePrice, product.discountPercentage)))}</b> <span>خصم {product.discountPercentage.toString()}%</span></li>)}</ul></div>}</section><ResilientRetailerStore /></>;
}
