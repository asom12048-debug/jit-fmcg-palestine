import Link from "next/link";
import { CatalogProductForm } from "@/components/catalog-product-form";
import { PricingForm } from "@/components/pricing-form";
import { StorefrontProductForm, StorefrontSettingsForm } from "@/components/storefront-admin-forms";
import { requireRole } from "@/lib/authorize";
import { prisma } from "@/lib/prisma";
import { storefrontPresentation, storefrontSettings } from "@/lib/storefront";
import "./catalog-editor.css";

export default async function ProductsPage() {
  const session = await requireRole(["ADMIN", "ACCOUNTANT"]);
  const isAdmin = session.user.role === "ADMIN";
  const [products, settings, presentation] = await Promise.all([prisma.product.findMany({ include: { supplier: true }, orderBy: { name: "asc" } }), isAdmin ? storefrontSettings() : null, isAdmin ? storefrontPresentation() : []]);
  const byProduct = new Map(presentation.map(row => [row.productId, row]));
  return <div className="admin-list-page"><div className="section-header"><div><p className="eyebrow">الكتالوج والهوامش</p><h2>إدارة الأصناف والعروض</h2><p>اسم العرض مستقل عن سجل الطلبات. الخصم الفعلي يضبطه نموذج التسعير.</p></div>{isAdmin ? <Link className="btn btn-primary" href="/admin/products/new">إضافة صنف</Link> : <span className="badge badge-info">عرض محاسبي</span>}</div>{settings && <StorefrontSettingsForm settings={settings} />}{!products.length ? <div className="empty-state">لا توجد منتجات مسجلة.</div> : <div className="product-admin-list">{products.map(product => <article className="product-admin-card" key={product.id}><div className="product-admin-identity"><span className={`badge ${product.isActive ? "badge-success" : "badge-danger"}`}>{product.isActive ? "نشط" : "متوقف"}</span><h3>{product.name}</h3><p>{product.sku} · {product.category} · {product.brand}</p><small>المورد: {product.supplier.name} · {product.unitSize}</small>{isAdmin && <><CatalogProductForm product={{ id: product.id, name: product.name, category: product.category, brand: product.brand, unitSize: product.unitSize, isActive: product.isActive }} /><StorefrontProductForm id={product.id} value={byProduct.get(product.id)} /></>}</div><PricingForm admin={isAdmin} p={{ id: product.id, wholesalePrice: product.wholesalePrice.toString(), discountPercentage: product.discountPercentage.toString(), cashbackPercentage: product.cashbackPercentage.toString() }} /></article>)}</div>}</div>;
}
