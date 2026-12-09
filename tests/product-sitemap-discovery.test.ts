import { afterEach, describe, expect, it, vi } from "vitest";
import robots from "../src/app/robots";

const origin = new URL("https:catalog.example.test").origin;
afterEach(() => vi.unstubAllEnvs());

describe("published product sitemap discovery", () => {
  it("advertises the root sitemap on the configured canonical HTTPS origin", () => {
    vi.stubEnv("PUBLIC_SITE_URL", origin);
    expect(robots()).toEqual({ rules: { userAgent: "*", allow: "/" }, sitemap: new URL("/sitemap.xml", origin).href });
  });
  it.each([undefined, new URL("http:catalog.example.test").origin, new URL("/staging", origin).href])("omits an invalid or unset sitemap origin (%s)", (value) => {
    vi.stubEnv("PUBLIC_SITE_URL", value);
    expect(robots()).not.toHaveProperty("sitemap");
  });
});
