import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { getServerSession } from "next-auth";
import { authOptions } from "@/auth";
import { CatalogGalleryView } from "@/components/catalog-gallery-view";
import { CatalogImage } from "@/components/catalog-product-media";
import { CatalogProductShare } from "@/components/catalog-product-share";
import { catalogProductPath } from "@/lib/catalog-product-path";
import { publicProduct } from "@/lib/public-product";
import { publicProductJsonLd, publicProductMetadata, publicSiteOrigin } from "@/lib/public-product-seo";
import "../../(retailer)/retailer/catalog/[productId]/product-detail.css";

export const dynamic = "force-dynamic";
const loadProduct = cache(publicProduct);
type Props = { params: Promise<{ productId: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const item = await loadProduct((await params).productId);
  return publicProductMetadata(item, publicSiteOrigin(process.env.PUBLIC_SITE_URL));
}

export default async function PublicProductPage({ params }: Props) {
  const { productId } = await params;
  const item = await loadProduct(productId);
  if (!item) notFound();
  const origin = publicSiteOrigin(process.env.PUBLIC_SITE_URL);
  const session = await getServerSession(authOptions);
  const isRetailer = session?.user.role === "RETAILER";
  const retailerPath = catalogProductPath(item.id);
  const href = isRetailer ? retailerPath : `/login?${new URLSearchParams({ callbackUrl: retailerPath })}`;
  return <main className="store-page catalog-product-detail public-product-page" style={{ maxWidth: "70rem", marginInline: "auto", padding: "1rem" }} dir="rtl" lang="ar">
    {origin && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: publicProductJsonLd(item, origin) }} />}
    <header className="public-product-header">
      <Link className="public-product-brand" href={isRetailer ? "/retailer" : "/login"} aria-label="العودة إلى زوّادة">
        <span className="public-product-brand-mark" aria-hidden="true" />
        <span><strong>زوّادة</strong><small dir="ltr" lang="en">ZAWADA</small></span>
      </Link>
      <span className="public-product-kicker">كتالوج المنتجات</span>
    </header>
    <div className="catalog-detail-grid">
      <div className="card catalog-detail-media">{item.photos.length ? <CatalogGalleryView photos={item.photos} name={item.name} width={640} height={420} /> : <p>لا توجد صور لهذا الصنف.</p>}</div>
      <article className="card catalog-detail-info">
        <p>{item.category}</p><h1>{item.name}</h1>
        {item.brand && <div className="catalog-detail-brand">{item.logo && <CatalogImage src={item.logo} alt="" width={64} height={36} />}<span>{item.brand}</span></div>}
        <p>{item.unitSize}</p>
        {item.description && <section><h2>عن الصنف</h2><p className="catalog-product-description">{item.description}</p></section>}
        <p>أسعار الجملة والطلب متاحان لحسابات التجار.</p>
        <Link className="btn btn-primary" href={href} prefetch={false}>{isRetailer ? "عرض السعر والطلب" : "سجّل دخولك لعرض السعر والطلب"}</Link>
        <CatalogProductShare productId={item.id} />
      </article>
    </div>
  </main>;
}
