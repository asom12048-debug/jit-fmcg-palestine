import { describe, expect, it } from "vitest";
import { catalogCrop } from "../src/lib/catalog-image-crop";

describe("catalog photo crop bounds", () => {
  it("centers a square crop without distorting a wide source", () => {
    expect(catalogCrop(1200, 800, 600, 600)).toEqual({ x: 200, y: 0, w: 800, h: 800 });
  });
  it("pans and zooms without leaving the source image", () => {
    expect(catalogCrop(1200, 800, 600, 600, 2, 100, 0)).toEqual({ x: 800, y: 0, w: 400, h: 400 });
    expect(catalogCrop(400, 800, 400, 200, 1, -10, 120)).toEqual({ x: 0, y: 600, w: 400, h: 200 });
  });
  it("rejects invalid and oversized dimensions", () => {
    for (const width of [0, -1, 2.5, 1601, NaN, Infinity]) expect(catalogCrop(1200, 800, width, 600)).toBeNull();
  });
});
