import { describe, expect, it } from "vitest";
import { catalogImageUrl } from "../src/lib/catalog-image-url";

const host = ["images", "test"].join(".");
const origin = ["https:", "", host].join("/");
describe("catalog image URLs", () => {
  it("accepts HTTPS raster image links without requiring a file extension", () => {
    expect(catalogImageUrl(origin + "/media?id=15#fragment")).toBe(origin + "/media?id=15");
  });
  it("rejects insecure, credentialed, relative, and oversized links", () => {
    const credentialed = new URL(origin); credentialed.username = "fixture";
    for (const value of [origin.replace("https:", "http:"), credentialed.href, "data:image/png;base64,FAKE", "/asset", origin + "/" + "a".repeat(2050)]) expect(catalogImageUrl(value)).toBeNull();
  });
});
