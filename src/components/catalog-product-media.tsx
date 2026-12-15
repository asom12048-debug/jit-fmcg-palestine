"use client";

import Image from "next/image";
import { useState } from "react";

export function CatalogImage({ src, alt, width, height }: { src: string; alt: string; width: number; height: number }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return <Image src={src} alt={alt} width={width} height={height} loading="lazy" unoptimized referrerPolicy="no-referrer" onError={() => setFailed(true)} style={{ display: "block", maxWidth: "100%", height: "auto", objectFit: "contain" }} />;
}
