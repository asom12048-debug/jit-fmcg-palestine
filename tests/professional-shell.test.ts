import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { extname, join, resolve } from "node:path";

const source = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");

function filesUnder(path: string, extension: string): string[] {
  const root = resolve(process.cwd(), path);
  return readdirSync(root, { withFileTypes: true }).flatMap(entry => {
    const absolute = join(root, entry.name);
    if (entry.isDirectory()) return filesUnder(absolute, extension);
    return extname(entry.name) === extension ? [absolute] : [];
  });
}

describe("نظام الواجهة الاحترافي", () => {
  it("يفرض اتجاه العربية وبيانات وصفية واضحة", () => {
    const layout = source("src/app/layout.tsx");
    expect(layout).toContain('lang="ar" dir="rtl"');
    expect(layout).toContain('applicationName: "JIT فلسطين"');
    expect(layout).toContain('import "./professional.css"');
  });

  it("يمنع إخفاء overflow أفقيًا على html أو body في جميع ملفات CSS", () => {
    const violations = filesUnder("src", ".css").flatMap(file => {
      const css = readFileSync(file, "utf8");
      const globalRules = css.match(/(?:^|})\s*(?:html|body|html\s*,\s*body|body\s*,\s*html)\s*\{[^}]*}/g) ?? [];
      return globalRules
        .filter(rule => /overflow-x\s*:\s*hidden/i.test(rule))
        .map(rule => `${file}: ${rule.trim()}`);
    });
    expect(violations).toEqual([]);
  });

  it("يوفر أهداف لمس وتمرير جداول محليًا ومساحات الهاتف الآمنة", () => {
    const css = source("src/app/professional.css");
    expect(css).toContain("--tap:44px");
    expect(css).toContain(".table-scroll");
    expect(css).toContain("overflow-x:auto");
    expect(css).toContain("env(safe-area-inset-bottom)");
    expect(css).toContain("@media(max-width:380px)");
    expect(css).toContain("@media(prefers-contrast:more)");
  });

  it("يصف الجلسة دون ادعاء اتصال ويحدد الصفحة النشطة", () => {
    const shell = source("src/components/shell.tsx");
    expect(shell).toContain("جلسة نشطة");
    expect(shell).toContain('aria-label="حالة الجلسة: نشطة"');
    expect(shell).not.toContain("حالة النظام: متصل");
    expect(shell).toContain('aria-current={active ? "page" : undefined}');
    expect(shell).toContain('href="#main-content"');
  });
});
