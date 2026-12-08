import Link from "next/link";
import { ResilientRetailerStore } from "@/components/resilient-retailer-store";
import { RetailerRewardPanel } from "@/components/retailer-reward-panel";
import { requireRole } from "@/lib/authorize";
import { storefrontProducts, storefrontSettings } from "@/lib/storefront";
import "./wholesale-offers.css";
const money = new Intl.NumberFormat("ar-PS", { style: "currency", currency: "ILS" });
export default async function Page() {
  const session = await requireRole(["RETAILER"]);
  const [settings, products] = await Promise.all([storefrontSettings(), storefrontProducts()]);
  const offers = products.filter(p => p.offerEnabled && Number(p.discountPercentage) > 0).sort((a,b) => Number(b.discountPercentage) - Number(a.discountPercentage)).slice(0,6);
  return <><section className="wholesale-offers" aria-labelledby="wholesale-title"><div><span>{settings.brand}</span><h1 id="wholesale-title">{settings.headline}</h1><Link href="/retailer/catalog">{settings.catalogTitle}</Link></div>{offers.length > 0 && <div><h2>{settings.offersTitle}</h2><ul>{offers.map(p => <li key={p.id}><strong>{p.offerLabel || p.name}</strong><small>{[p.brand,p.unitSize].filter(Boolean).join(" · ")}</small><b>{money.format(Number(p.netPrice))}</b> <span>خصم {p.discountPercentage}%</span><div><Link prefetch={false} href={`/retailer/catalog?product=${encodeURIComponent(p.id)}`}>عرض الصنف</Link></div></li>)}</ul></div>}</section><RetailerRewardPanel ownerId={session.user.id} /><ResilientRetailerStore /></>;
}
