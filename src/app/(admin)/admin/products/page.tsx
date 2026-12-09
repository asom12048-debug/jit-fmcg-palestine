import Link from "next/link";
import { CatalogProductForm } from "@/components/catalog-product-form";
import { PricingForm } from "@/components/pricing-form";
import { StorefrontProductForm, StorefrontSettingsForm } from "@/components/storefront-admin-forms";
import { requireRole } from "@/lib/authorize";
import { nis } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { storefrontPresentation, storefrontSettings } from "@/lib/storefront";
import "./catalog-editor.css";

export default async function ProductsPage() {
  const session = await requireRole(["ADMIN", "ACCOUNTANT"]);
  const isAdmin = session.user.role === "ADMIN";
  const [products, settings, presentation] = await Promise.all([prisma.product.findMany({ include: { supplier: true }, orderBy: { name: "asc" } }), isAdmin ? storefrontSettings() : null, isAdmin ? storefrontPresentation() : []]);
  const byProduct = new Map(presentation.map(row => [row.productId, row]));
  return <div className="admin-list-page">
    <div className="section-header"><div><p className="eyebrow">الكتالوج والهوامش</p><h1>إدارة الأصناف والعروض</h1><p>الخصم المعروض يُحسب من إعدادات التسعير.</p></div>{isAdmin ? <div style={{ display: "flex", gap: ".5rem", flexWrap: "wrap" }}><Link className="btn btn-primary" href="/admin/products/new">إضافة صنف +</Link><Link className="btn btn-secondary" href="/admin/products/merchandising">صور ومحتوى الكتالوج</Link></div> : <span className="badge badge-info">عرض محاسبي</span>}</div>
    {settings && <StorefrontSettingsForm settings={settings} />}
    {!products.length ? <div className="empty-state">لا توجد منتجات مسجلة.</div> : <section className="card hasad-sheet" aria-label="الأصناف">
      <div className="hasad-table-wrap" tabIndex={0} role="region" aria-label="جدول الأصناف"><table className="hasad-table"><thead><tr><th scope="col">الصنف</th><th scope="col">القسم / النوع</th><th scope="col">الماركة</th><th scope="col">سعر العلبة</th><th scope="col">الحالة</th><th scope="col">الإجراءات</th></tr></thead><tbody>{products.map(product => { const extra = byProduct.get(product.id); return <tr key={product.id}><th scope="row">{extra?.displayName ?? product.name}<br/><small><bdi>{product.sku}</bdi></small></th><td>{[product.category, extra?.productType].filter(Boolean).join(" / ")}</td><td>{product.brand || "غير محددة"}</td><td>{nis(product.wholesalePrice)}</td><td><span className={`badge ${product.isActive ? "badge-success" : "badge-danger"}`}>{product.isActive ? "نشط" : "متوقف"}</span></td><td><a href={`#catalog-product-${product.id}`}>{isAdmin ? "تفاصيل وتعديل" : "عرض التفاصيل"}</a></td></tr>; })}</tbody></table></div>
    </section>}
    <div className="product-admin-list">{products.map(product => <details className="product-admin-card" id={`catalog-product-${product.id}`} key={product.id} open>
      <summary>{product.name} · <bdi>{product.sku}</bdi></summary><div className="product-admin-identity"><small>المورد: {product.supplier.name} · {product.unitSize}</small>{isAdmin && <><CatalogProductForm product={{ id: product.id, name: product.name, category: product.category, brand: product.brand, unitSize: product.unitSize, isActive: product.isActive }} /><StorefrontProductForm id={product.id} value={byProduct.get(product.id)} /></>}</div>
      <PricingForm admin={isAdmin} p={{ id: product.id, wholesalePrice: product.wholesalePrice.toString(), discountPercentage: product.discountPercentage.toString(), cashbackPercentage: product.cashbackPercentage.toString() }} />
    </details>)}</div>
  </div>;
}
