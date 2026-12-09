import { describe, expect, it } from "vitest";
import { moveGalleryImage, sameGalleryOrder, validGalleryOrder } from "../src/lib/catalog-gallery-order";

const a = "1d3303bc-6284-44c8-b44e-99a0499db120";
const b = "1d3303bc-6284-44c8-b44e-99a0499db121";
const c = "1d3303bc-6284-44c8-b44e-99a0499db122";
describe("catalog gallery ordering", () => {
  it("moves in either direction without losing or mutating IDs", () => {
    const initial = Object.freeze([a,b,c]);
    expect(moveGalleryImage(initial,a,c)).toEqual([b,c,a]);
    expect(moveGalleryImage(initial,c,a)).toEqual([c,a,b]);
    expect(moveGalleryImage(initial,"missing",a)).toEqual(initial);
    expect(sameGalleryOrder(initial,[b,a,c])).toBe(false);
  });
  it("rejects duplicates, invalid IDs and oversized orders", () => {
    expect(validGalleryOrder([a,b,c])).toBe(true);
    for (const bad of [null,[a],[a,a],[a,"bad"],[a,b,c,a,b,c]]) expect(validGalleryOrder(bad)).toBe(false);
  });
});
