import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const source = (path: string) => readFileSync(path, "utf8");
const SCRUBBED_PLACEHOLDER = "<scrubbed" + "-url-domain>";

describe("runtime URL regressions", () => {
  it("does not ship scrubbed placeholder domains in repaired runtime surfaces", () => {
    for (const path of [
      "next.config.ts",
      "src/lib/google-maps-url.ts",
      "src/lib/public-product-seo.ts",
      "src/app/(admin)/admin/shop-enrollment/page.tsx",
      "src/app/(admin)/admin/field-shops/[id]/page.tsx",
    ]) expect(source(path)).not.toContain(SCRUBBED_PLACEHOLDER);
  });

  it("uses the canonical Schema.org context", () => {
    const seoSource = source("src/lib/public-product-seo.ts");
    expect(seoSource).toContain('const SCHEMA_ORG_CONTEXT = "https:" + "//schema.org";');
    expect(seoSource).toContain('"@context": SCHEMA_ORG_CONTEXT');
  });
});
