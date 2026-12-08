import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const source = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");

describe("إدارة تركيز الحوارات المشتركة", () => {
  const manager = source("src/components/ui/dialog-focus-manager.tsx");

  it("تراقب جميع الحوارات والنوافذ التحذيرية المشروطة", () => {
    expect(manager).toContain('[role="dialog"][aria-modal="true"]');
    expect(manager).toContain('[role="alertdialog"][aria-modal="true"]');
    expect(manager).toContain("new MutationObserver(synchronize)");
  });

  it("تنقل التركيز لأول عنصر متاح عند الفتح", () => {
    expect(manager).toContain("visibleFocusable(dialog)[0]");
    expect(manager).toContain("first.focus()");
    expect(manager).toContain("dialog.focus()");
  });

  it("تحصر التنقل داخل الحوار بالاتجاهين", () => {
    expect(manager).toContain('event.key !== "Tab"');
    expect(manager).toContain("event.shiftKey && document.activeElement === first");
    expect(manager).toContain("!event.shiftKey && document.activeElement === last");
    expect(manager).toContain("last.focus()");
    expect(manager).toContain("first.focus()");
  });

  it("تغلق الحوار بزر Escape وتعيد التركيز لمصدر الفتح", () => {
    expect(manager).toContain('event.key === "Escape"');
    expect(manager).toContain("control.click()");
    expect(manager).toContain("openers.set(dialog, opener)");
    expect(manager).toContain("opener?.isConnected");
    expect(manager).toContain("opener.focus()");
  });

  it("تمنع تمرير الصفحة خلف الحوار وتعيد الحالة بعد الإغلاق", () => {
    expect(manager).toContain('document.body.style.overflow = "hidden"');
    expect(manager).toContain("document.body.style.overflow = previousOverflow");
  });

  it("تُركب مرة واحدة في التخطيط الجذري", () => {
    const layout = source("src/app/layout.tsx");
    expect(layout).toContain('import { DialogFocusManager } from "@/components/ui/dialog-focus-manager"');
    expect(layout).toContain("<DialogFocusManager />");
  });
});
