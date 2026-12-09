import Link from "next/link";
import { CatalogMerchandisingForm } from "@/components/catalog-merchandising-form";
import { CatalogGalleryEditor } from "@/components/catalog-gallery-editor";
import { CatalogProductForm } from "@/components/catalog-product-form";
import { PricingForm } from "@/components/pricing-form";
import { StorefrontProductForm, StorefrontSettingsForm } from "@/components/storefront-admin-forms";
import { requireRole } from "@/lib/authorize";
import { catalogGalleries } from "@/lib/catalog-gallery";
import { prisma } from "@/lib/prisma";
import { storefrontPresentation, storefrontSettings } from "@/lib/storefront";
import "../catalog-editor.css";

export default async function MerchandisingPage() {
  await requireRole(["ADMIN"]);
  const [products, details, settings, brandMedia, galleries] = await Promise.all([
    prisma.product.findMany({ select: { id: true, name: true, sku: true, brand: true, category: true, unitSize: true, isActive: true, wholesalePrice: true, discountPercentage: true, cashbackPercentage: true }, orderBy: [{ name: "asc" }, { id: "asc" }] }),
    storefrontPresentation(), storefrontSettings(),
    prisma.$queryRaw<{ brand: string; imageUrl: string }[]>`SELECT "brand", "imageUrl" FROM "StorefrontBrandMedia"`,
    catalogGalleries(false),
  ]);
  const byProduct = new Map(details.map(item => [item.productId, item]));
  const byBrand = new Map(brandMedia.map(item => [item.brand, item.imageUrl]));
  const brands = [...new Set(products.flatMap(p => p.brand ? [p.brand] : []))].sort((a,b) => a.localeCompare(b,"ar"));
  return <div className="admin-list-page">
    <header className="section-header"><div><h1>صور ومحتوى الكتالوج</h1><p>مركز إدارة الأصناف: البيانات والأسعار والعروض والصور.</p></div><div style={{ display: "flex", gap: ".5rem", flexWrap: "wrap" }}><Link href="/admin/products/new" className="btn btn-primary">إضافة صنف</Link><Link href="/admin/products" className="btn btn-secondary">جدول الأصناف</Link></div></header>
    <StorefrontSettingsForm settings={settings} />
    <section className="card" aria-labelledby="merch-products"><h2 id="merch-products">الأصناف</h2>{!products.length && <p>لا توجد أصناف بعد.</p>}{products.map(p => {
      const value = byProduct.get(p.id);
      return <details className="product-admin-card" key={p.id}><summary>{p.name} · <bdi>{p.sku}</bdi>{!p.isActive && " · مخفي"}</summary>
        <CatalogProductForm product={{ id: p.id, name: p.name, brand: p.brand, category: p.category, unitSize: p.unitSize, isActive: p.isActive }} />
        <StorefrontProductForm id={p.id} value={value} />
        <details><summary>الأسعار والخصم والمكافآت</summary><PricingForm admin p={{ id: p.id, wholesalePrice: p.wholesalePrice.toString(), discountPercentage: p.discountPercentage.toString(), cashbackPercentage: p.cashbackPercentage.toString() }} /></details>
        <details><summary>النبذة وصورة الصنف الرئيسية</summary><CatalogMerchandisingForm id={p.id} description={value?.description} imageUrl={value?.imageUrl} /></details>
        <details><summary>معرض صور الصنف</summary><CatalogGalleryEditor productId={p.id} imageIds={galleries.get(p.id) ?? []} /></details>
      </details>;
    })}</section>
    <section className="card" aria-labelledby="merch-brands"><h2 id="merch-brands">الماركات</h2>{!brands.length && <p>أضف ماركة إلى صنف أولًا.</p>}{brands.map(brand => <details className="product-admin-card" key={brand}><summary>{brand}</summary><CatalogMerchandisingForm brand={brand} imageUrl={byBrand.get(brand)} /></details>)}</section>
  </div>;
}
