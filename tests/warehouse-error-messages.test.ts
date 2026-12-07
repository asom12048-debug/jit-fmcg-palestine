import { describe, expect, it } from "vitest";
import { fulfillmentErrorMessage, loadingDeliveryErrorMessage } from "@/lib/warehouse-error-messages";

const errorBody = (code: string, message = "رسالة الخادم") => ({ ok: false, error: { code, message }, requestId: "test-request" });

describe("رسائل أخطاء التجهيز", () => {
  it.each([
    ["INSUFFICIENT_STOCK", "المخزون غير كافٍ لتنفيذ الطلب بالكميات المطلوبة."],
    ["INVALID_STATE", "تغيرت حالة الطلب ولا تسمح بهذه العملية. حدّث الصفحة وراجع الحالة."],
    ["ORDER_NOT_FOUND", "لم يعد الطلب موجودًا أو لم يعد متاحًا للتنفيذ."],
    ["P2025", "لم يعد الطلب موجودًا أو لم يعد متاحًا للتنفيذ."],
    ["FORBIDDEN", "لا تملك الصلاحية اللازمة لتنفيذ هذه العملية."],
    ["VALIDATION_ERROR", "بيانات عملية التجهيز غير صالحة. راجع المستودع والطلب."],
  ])("يحوّل %s إلى الرسالة التشغيلية الصحيحة", (code, expected) => {
    expect(fulfillmentErrorMessage(errorBody(code))).toBe(expected);
  });

  it("يعرض رسالة الخادم الآمنة للرمز غير المعروف", () => {
    expect(fulfillmentErrorMessage(errorBody("UNKNOWN", "تعذر إكمال الحجز حاليًا."))).toBe("تعذر إكمال الحجز حاليًا.");
  });

  it("يستخدم رسالة بديلة عندما تكون الاستجابة غير صالحة", () => {
    expect(fulfillmentErrorMessage({})).toBe("تعذر تنفيذ العملية. لم يتم تسجيل تغيير على الطلب.");
  });
});

describe("رسائل أخطاء التحميل والتسليم", () => {
  it.each([
    ["PROOF_REQUIRED", "التوقيع وصورة التسليم مطلوبان."],
    ["INVALID_STATE", "تغيرت حالة الطلب ولا تسمح بهذه العملية."],
    ["DRIVER_SHIFT_REQUIRED", "يجب أن تكون لدى السائق وردية مفتوحة قبل استلام العهدة."],
    ["INVALID_PAYMENT", "راجع طريقة الدفع والمبلغ المحصل."],
    ["ORDER_NOT_FOUND", "لم يعد الطلب موجودًا أو لم يعد متاحًا للتنفيذ."],
    ["P2025", "لم يعد الطلب موجودًا أو لم يعد متاحًا للتنفيذ."],
    ["FORBIDDEN", "لا تملك الصلاحية اللازمة لتنفيذ هذه العملية."],
    ["VALIDATION_ERROR", "بيانات التحميل أو إثبات التسليم غير صالحة."],
  ])("يحوّل %s إلى الرسالة التشغيلية الصحيحة", (code, expected) => {
    expect(loadingDeliveryErrorMessage(errorBody(code))).toBe(expected);
  });

  it("يعرض رسالة الخادم الآمنة للرمز غير المعروف", () => {
    expect(loadingDeliveryErrorMessage(errorBody("UNKNOWN", "تعذر إكمال التوثيق حاليًا."))).toBe("تعذر إكمال التوثيق حاليًا.");
  });

  it("يدعم صيغة الخطأ الانتقالية", () => {
    expect(loadingDeliveryErrorMessage({ error: "خطأ تشغيلي قديم" })).toBe("خطأ تشغيلي قديم");
  });

  it("يستخدم رسالة بديلة عندما تكون الاستجابة غير صالحة", () => {
    expect(loadingDeliveryErrorMessage(null)).toBe("تعذر تنفيذ العملية. لم يتم تسجيل أي تغيير.");
  });
});
