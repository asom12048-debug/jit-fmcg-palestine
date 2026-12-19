import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const domain = "src/modules/orders/domain";

/** Fail closed on new domain imports, including shared helpers that conceal ORM dependencies. */
describe("orders domain isolation", () => {
  it("has no runtime or type imports from persistence, application, HTTP, or shared Prisma money", () => {
    for (const name of readdirSync(domain).filter(file => file.endsWith(".ts"))) {
      const source = readFileSync(join(domain, name), "utf8");
      const imports = [...source.matchAll(/\b(?:import|export)\s+(?:type\s+)?(?:[^;]*?\s+from\s+)?["']([^"']+)["']/g)].map(match => match[1]);
      expect(imports, name).toEqual([]);
    }
  });
});
