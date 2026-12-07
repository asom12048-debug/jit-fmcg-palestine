import { apiErrorCode, apiErrorMessage } from "@/lib/api-response";

export function fulfillmentErrorMessage(body: unknown) {
  const code = apiErrorCode(body);
  if (code === "INSUFFICIENT_STOCK") return "المخزون غير كافٍ لتنفيذ الطلب بالكميات المطلوبة.";
  if (code === "INVALID_STATE") return "تغيرت حالة الطلب ولا تسمح بهذه العملية. حدّث الصفحة وراجع الحالة.";
  if (code === "ORDER_NOT_FOUND" || code === "P2025") return "لم يعد الطلب موجودًا أو لم يعد متاحًا للتنفيذ.";
  if (code === "FORBIDDEN") return "لا تملك الصلاحية اللازمة لتنفيذ هذه العملية.";
  if (code === "VALIDATION_ERROR") return "بيانات عملية التجهيز غير صالحة. راجع المستودع والطلب.";
  return apiErrorMessage(body, "تعذر تنفيذ العملية. لم يتم تسجيل تغيير على الطلب.");
}

export function loadingDeliveryErrorMessage(body: unknown) {
  const code = apiErrorCode(body);
  if (code === "PROOF_REQUIRED") return "التوقيع وصورة التسليم مطلوبان.";
  if (code === "INVALID_STATE") return "تغيرت حالة الطلب ولا تسمح بهذه العملية.";
  if (code === "DRIVER_SHIFT_REQUIRED") return "يجب أن تكون لدى السائق وردية مفتوحة قبل استلام العهدة.";
  if (code === "INVALID_PAYMENT") return "راجع طريقة الدفع والمبلغ المحصل.";
  if (code === "ORDER_NOT_FOUND" || code === "P2025") return "لم يعد الطلب موجودًا أو لم يعد متاحًا للتنفيذ.";
  if (code === "FORBIDDEN") return "لا تملك الصلاحية اللازمة لتنفيذ هذه العملية.";
  if (code === "VALIDATION_ERROR") return "بيانات التحميل أو إثبات التسليم غير صالحة.";
  return apiErrorMessage(body, "تعذر تنفيذ العملية. لم يتم تسجيل أي تغيير.");
}
