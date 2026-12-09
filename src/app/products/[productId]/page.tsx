import Link from "next/link";
import { notFound } from "next/navigation";
import { CatalogGalleryView } from "@/components/catalog-gallery-view";
import { CatalogImage } from "@/components/catalog-product-media";
import { CatalogProductShare } from "@/components/catalog-product-share";
import { catalogProductPath } from "@/lib/catalog-product-path";
import { publicProduct } from "@/lib/public-product";
import "../../(retailer)/retailer/catalog/[productId]/product-detail.css";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };

export default async function PublicProductPage({ params }: { params: Promise<{ productId: string }> }) {
  const { productId } = await params;
  const item = await publicProduct(productId);
  if (!item) notFound();
  return <main className="store-page catalog-product-detail" style={{ maxWidth: "70rem", marginInline: "auto", padding: "1rem" }} dir="rtl" lang="ar">
    <p>حصاد للأعمال · معاينة الصنف</p>
    <div className="catalog-detail-grid">
      <div className="card catalog-detail-media">{item.photos.length ? <CatalogGalleryView photos={item.photos} name={item.name} width={640} height={420} /> : <p>لا توجد صور لهذا الصنف.</p>}</div>
      <article className="card catalog-detail-info">
        <p>{item.category}</p><h1>{item.name}</h1>
        {item.brand && <div className="catalog-detail-brand">{item.logo && <CatalogImage src={item.logo} alt="" width={64} height={36} />}<span>{item.brand}</span></div>}
        <p>{item.unitSize}</p>
        {item.description && <section><h2>عن الصنف</h2><p className="catalog-detail-description">{item.description}</p></section>}
        <p>أسعار الجملة والطلب متاحان لحسابات التجار.</p>
        <div className="catalog-detail-actions"><Link className="btn btn-primary" href="/login">تسجيل دخول التاجر</Link><Link className="btn btn-secondary" href={catalogProductPath(item.id)} prefetch={false}>فتح الصنف بحساب التاجر</Link></div>
        <CatalogProductShare productId={item.id} />
      </article>
    </div>
  </main>;
}
