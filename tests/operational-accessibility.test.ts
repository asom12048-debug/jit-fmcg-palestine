import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function source(path: string) {
  return readFileSync(resolve(process.cwd(), path), "utf8");
}

describe("إتاحة واجهات العمليات", () => {
  it("يحمي حالة تسجيل الخروج من التكرار ويعلن الانشغال", () => {
    const text = source("src/components/logout-button.tsx");
    expect(text).toContain('aria-busy={busy}');
    expect(text).toContain('disabled={busy}');
    expect(text).toContain('جارٍ تسجيل الخروج...');
  });

  it("يربط مساحة التوقيع بالتعليمات والحالة المعلنة", () => {
    const text = source("src/components/warehouse/signature-pad.tsx");
    expect(text).toContain('<fieldset className="signature-wrap">');
    expect(text).toContain('<legend>توقيع المستلم</legend>');
    expect(text).toContain('aria-describedby="signature-help signature-status"');
    expect(text).toContain('id="signature-status" role="status" aria-live="polite"');
    expect(text).toContain('disabled={!signed}');
  });

  it("يميز نجاح إنشاء المستودع عن الخطأ لقارئات الشاشة", () => {
    const text = source("src/components/warehouse/warehouse-create-form.tsx");
    expect(text).toContain('aria-busy={busy}');
    expect(text).toContain('role={feedback.tone==="error"?"alert":"status"}');
    expect(text).toContain('aria-live="polite"');
  });

  it("يعلن رسائل التجهيز والتحميل حسب النتيجة", () => {
    for (const path of ["src/components/warehouse/fulfillment-board.tsx", "src/components/warehouse/loading-delivery-board.tsx"]) {
      const text = source(path);
      expect(text).toContain('role={');
      expect(text).toContain('"alert"');
      expect(text).toContain('"status"');
      expect(text).toContain('aria-live="polite"');
    }
  });

  it("يحدد الرابط النشط دلاليًا ويتيح تجاوز التنقل", () => {
    const text = source("src/components/shell.tsx");
    expect(text).toContain('className="skip-link"');
    expect(text).toContain('href="#main-content"');
    expect(text).toContain('aria-current={active ? "page" : undefined}');
    expect(text).toContain('id="main-content"');
    expect(text).toContain('tabIndex={-1}');
  });
});
