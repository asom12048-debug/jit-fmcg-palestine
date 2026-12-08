import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const source = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");

describe("نظام الواجهة الاحترافي", () => {
  it("يفرض اتجاه العربية وبيانات وصفية واضحة", () => {
    const layout = source("src/app/layout.tsx");
    expect(layout).toContain('lang="ar" dir="rtl"');
    expect(layout).toContain('applicationName: "JIT فلسطين"');
    expect(layout).toContain('import "./professional.css"');
  });

  it("يوفر أهداف لمس وحماية من التمرير الأفقي ومساحات الهاتف الآمنة", () => {
    const css = source("src/app/professional.css");
    expect(css).toContain("--tap:44px");
    expect(css).toContain("overflow-x:hidden");
    expect(css).toContain("env(safe-area-inset-bottom)");
    expect(css).toContain("@media(max-width:380px)");
    expect(css).toContain("@media(prefers-contrast:more)");
  });

  it("يعلن حالة الاتصال ويحدد الصفحة النشطة", () => {
    const shell = source("src/components/shell.tsx");
    expect(shell).toContain('role="status"');
    expect(shell).toContain('aria-label="حالة النظام: متصل"');
    expect(shell).toContain('aria-current={active ? "page" : undefined}');
    expect(shell).toContain('href="#main-content"');
  });
});
