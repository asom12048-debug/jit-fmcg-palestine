"use client";

import { useState } from "react";
import { CatalogImage } from "./catalog-product-media";

export function CatalogGalleryView({ photos, name, width = 300, height = 150 }: { photos: string[]; name: string; width?: number; height?: number }) {
  const [current, setCurrent] = useState<string | null>(null);
  const source = current && photos.includes(current) ? current : photos[0];
  if (!source) return null;
  const index = photos.indexOf(source);
  return <section aria-label={`صور ${name}`}>
    <CatalogImage key={source} src={source} alt={photos.length === 1 ? name : `${name}، الصورة ${index + 1}`} width={width} height={height} />
    {photos.length > 1 && <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: ".45rem", flexWrap: "wrap" }}><button type="button" className="btn btn-secondary" aria-label={`الصورة السابقة: ${name}`} onClick={() => setCurrent(photos[(index + photos.length - 1) % photos.length])}>السابق</button><span role="status">{index + 1} / {photos.length}</span><button type="button" className="btn btn-secondary" aria-label={`الصورة التالية: ${name}`} onClick={() => setCurrent(photos[(index + 1) % photos.length])}>التالي</button></div>}
  </section>;
}
