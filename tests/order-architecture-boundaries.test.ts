import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";

const root = resolve(process.cwd(), "src/modules/orders");

function sources(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? sources(path) : /\.[cm]?[jt]sx?$/.test(entry.name) ? [path] : [];
  });
}

function imports(path: string): string[] {
  const source = readFileSync(path, "utf8");
  return [...source.matchAll(/\b(?:import|export)\s+(?:type\s+)?(?:[^;]*?\s+from\s+)?["']([^"']+)["']/g)].map(match => match[1]);
}

describe("orders architectural dependency boundaries", () => {
  it("domain does not import Prisma, infrastructure, application or presentation", () => {
    for (const path of sources(join(root, "domain"))) {
      for (const specifier of imports(path)) {
        expect(specifier, `${path}: ${specifier}`).not.toMatch(/(?:generated\/prisma|@prisma\/|\/infrastructure(?:\/|$)|\/application(?:\/|$)|\/presentation(?:\/|$)|^next(?:\/|$)|^react$)/);
      }
    }
  });

  it("application does not import infrastructure, generated Prisma or presentation", () => {
    for (const path of sources(join(root, "application"))) {
      for (const specifier of imports(path)) {
        expect(specifier, `${path}: ${specifier}`).not.toMatch(/(?:generated\/prisma|@prisma\/|\/infrastructure(?:\/|$)|\/presentation(?:\/|$))/);
      }
    }
  });
});
