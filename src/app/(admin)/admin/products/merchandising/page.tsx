import Link from "next/link";
import { CatalogMerchandisingForm } from "@/components/catalog-merchandising-form";
import { requireRole } from "@/lib/authorize";
import { prisma } from "@/lib/prisma";
import "../catalog-editor.css";

export default async function MerchandisingPage() {
  await requireRole(["ADMIN"]);
  const [products, details, brandMedia] = await Promise.all([
    prisma.product.findMany({ select: { id: true, name: true, sku: true, brand: true, isActive: true }, orderBy: [{ name: "asc" }, { id: "asc" }] }),
    prisma.$queryRaw<{ productId: string; description: string | null; imageUrl: string | null }[]>`SELECT "productId", "description", "imageUrl" FROM "StorefrontProduct" WHERE "imageUrl" IS NOT NULL OR "description" IS NOT NULL`,
    prisma.$queryRaw<{ brand: string; imageUrl: string }[]>`SELECT "brand", "imageUrl" FROM "StorefrontBrandMedia"`,
  ]);
  const byProduct = new Map(details.map(item => [item.productId, item]));
  const byBrand = new Map(brandMedia.map(item => [item.brand, item.imageUrl]));
  const brands = [...new Set(products.flatMap(p => p.brand ? [p.brand] : []))].sort((a,b) => a.localeCompare(b,"ar"));
  return <div className="admin-list-page">
    <header className="section-header"><div><h1>صور ومحتوى الكتالوج</h1><p>عدّل وصف الأصناف وصورها وشعارات الماركات من مكان واحد.</p></div><Link href="/admin/products" className="btn btn-secondary">الأصناف والتسعير</Link></header>
    <section className="card" aria-labelledby="merch-products"><h2 id="merch-products">الأصناف</h2>{!products.length && <p>لا توجد أصناف بعد.</p>}{products.map(p => <details className="product-admin-card" key={p.id}><summary>{p.name} · <bdi>{p.sku}</bdi>{!p.isActive && " · مخفي"}</summary><CatalogMerchandisingForm id={p.id} description={byProduct.get(p.id)?.description} imageUrl={byProduct.get(p.id)?.imageUrl} /></details>)}</section>
    <section className="card" aria-labelledby="merch-brands"><h2 id="merch-brands">الماركات</h2>{!brands.length && <p>أضف ماركة إلى صنف أولًا.</p>}{brands.map(brand => <details className="product-admin-card" key={brand}><summary>{brand}</summary><CatalogMerchandisingForm brand={brand} imageUrl={byBrand.get(brand)} /></details>)}</section>
  </div>;
}
