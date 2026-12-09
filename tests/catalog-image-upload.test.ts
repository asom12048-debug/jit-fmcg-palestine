import { describe, expect, it } from "vitest";
import { CATALOG_IMAGE_MAX_BYTES, detectCatalogImage } from "../src/lib/catalog-image-upload";

describe("catalog upload signatures", () => {
  it("recognizes the supported image signatures", () => {
    const png = Uint8Array.of(137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82);
    const jpeg = new Uint8Array(16); jpeg.set([255,216,255]); jpeg.set([255,217],14);
    const webp = new TextEncoder().encode("RIFF____WEBPVP8L");
    expect([png,jpeg,webp].map(detectCatalogImage)).toEqual(["image/png","image/jpeg","image/webp"]);
  });
  it("rejects non-image, truncated and oversized input", () => {
    expect(detectCatalogImage(new TextEncoder().encode("<svg><title>not supported</title></svg>"))).toBeNull();
    expect(detectCatalogImage(Uint8Array.of(137,80,78,71))).toBeNull();
    const oversized = new Uint8Array(CATALOG_IMAGE_MAX_BYTES + 1);
    oversized.set([255,216,255]); oversized.set([255,217], oversized.length - 2);
    expect(detectCatalogImage(oversized)).toBeNull();
  });
});
