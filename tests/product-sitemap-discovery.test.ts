import { afterEach, describe, expect, it, vi } from "vitest";
import robots from "../src/app/robots";

afterEach(() => vi.unstubAllEnvs());

describe("published product sitemap discovery", () => {
  it("advertises the root sitemap on the configured canonical HTTPS origin", () => {
    vi.stubEnv("PUBLIC_SITE_URL", "https://<scrubbed-url-domain>");
    expect(robots()).toEqual({ rules: { userAgent: "*", allow: "/" }, sitemap: "https://<scrubbed-url-domain>/sitemap.xml" });
  });
  it.each([undefined, "http://<scrubbed-url-domain>", "https://<scrubbed-url-domain>/staging"])("omits an invalid or unset sitemap origin (%s)", (origin) => {
    vi.stubEnv("PUBLIC_SITE_URL", origin);
    expect(robots()).not.toHaveProperty("sitemap");
  });
});
