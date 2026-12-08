import { describe, expect, it } from "vitest";
import { driverDeliveryErrorMessage, driverDepositErrorMessage, pricingErrorMessage, receiptErrorMessage } from "@/lib/operation-error-messages";

const body = (code: string, message = "رسالة خادم آمنة") => ({ ok: false, error: { code, message }, requestId: "test" });

describe("رسائل أخطاء العمليات المتبقية", () => {
  it.each([
    [receiptErrorMessage, "PRODUCT_SUPPLIER_MISMATCH", "يوجد صنف لا يتبع المورد المحدد."],
    [receiptErrorMessage, "INVALID_RECEIVING_LOCATION", "منطقة الاستلام غير صالحة للمستودع المحدد."],
    [driverDeliveryErrorMessage, "ORDER_NOT_ASSIGNED", "الطلب غير معين لهذه الوردية."],
    [driverDeliveryErrorMessage, "CASH_MUST_EQUAL_COD", "المبلغ المحصل يجب أن يطابق المبلغ المطلوب."],
    [driverDepositErrorMessage, "SHIFT_NOT_OPEN", "الوردية لم تعد مفتوحة. حدّث الصفحة قبل المتابعة."],
    [driverDepositErrorMessage, "DEPOSIT_EXCEEDS_CASH", "مبلغ الإيداع أكبر من النقد المتوقع في اليد."],
    [pricingErrorMessage, "FORBIDDEN", "تعديل التسعير متاح للمدير فقط."],
    [pricingErrorMessage, "P2025", "المنتج المطلوب لم يعد موجودًا."],
  ])("يعيد الرسالة التشغيلية الصحيحة", (formatter, code, expected) => {
    expect(formatter(body(code))).toBe(expected);
  });

  it.each([receiptErrorMessage, driverDeliveryErrorMessage, driverDepositErrorMessage, pricingErrorMessage])("يمرر رسالة الخادم الآمنة للرموز غير المعروفة", (formatter) => {
    expect(formatter(body("UNKNOWN"))).toBe("رسالة خادم آمنة");
  });
});
