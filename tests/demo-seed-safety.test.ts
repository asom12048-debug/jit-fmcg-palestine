import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const source = readFileSync("prisma/seed.ts", "utf8");

describe("demo seed safety", () => {
  it("fails closed in production", () => {
    expect(source).toContain('process.env.NODE_ENV === "production"');
    expect(source).toContain("Demo seed is disabled in production");
  });

  it("requires explicit local opt-in and a supplied password", () => {
    expect(source).toContain('process.env.ALLOW_DEMO_SEED !== "true"');
    expect(source).toContain("DEMO_SEED_PASSWORD");
    expect(source).toContain("restricted to a local database");
  });

  it("does not embed or print a demo password", () => {
    expect(source).not.toMatch(/hash\("[^"]+"/);
    expect(source).not.toMatch(/Password:/);
  });
});
