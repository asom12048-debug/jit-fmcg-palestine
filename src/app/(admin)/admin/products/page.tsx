import { PricingForm } from "@/components/pricing-form";
import { requireRole } from "@/lib/authorize";
import { prisma } from "@/lib/prisma";

export default async function ProductsPage() {
  const session = await requireRole(["ADMIN", "ACCOUNTANT"]);
  const products = await prisma.product.findMany({ include: { supplier: true }, orderBy: { name: "asc" } });
  const isAdmin = session.user.role === "ADMIN";

  return <div className="admin-list-page"><div className="section-header"><div><p className="eyebrow">الكتالوج والهوامش</p><h2>إدارة التسعير</h2><p>راجع سعر الجملة والخصم والكاش باك لكل منتج. صلاحية الحفظ محصورة بالمدير.</p></div><span className={`badge ${isAdmin ? "badge-success" : "badge-info"}`}>{isAdmin ? "صلاحية تعديل" : "عرض محاسبي"}</span></div>{products.length === 0 ? <div className="empty-state">لا توجد منتجات مسجلة.</div> : <div className="product-admin-list">{products.map((product) => <article className="product-admin-card" key={product.id}><div className="product-admin-identity"><span className={`badge ${product.isActive ? "badge-success" : "badge-danger"}`}>{product.isActive ? "نشط" : "متوقف"}</span><h3>{product.name}</h3><p>{product.sku} · {product.category}</p><small>المورد: {product.supplier.name} · {product.unitSize}</small></div><PricingForm admin={isAdmin} p={{ id: product.id, wholesalePrice: product.wholesalePrice.toString(), discountPercentage: product.discountPercentage.toString(), cashbackPercentage: product.cashbackPercentage.toString() }} /></article>)}</div>}</div>;
}
