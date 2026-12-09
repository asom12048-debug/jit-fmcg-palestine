import type { MetadataRoute } from "next";
import { publicSiteOrigin } from "@/lib/public-product-seo";

export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  const origin = publicSiteOrigin(process.env.PUBLIC_SITE_URL);
  return {
    rules: { userAgent: "*", allow: "/" },
    ...(origin ? { sitemap: new URL("/sitemap.xml", origin).href } : {}),
  };
}
