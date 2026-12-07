import { describe, expect, it } from "vitest";
import { apiData, apiErrorCode, apiErrorMessage, apiErrorResponse, apiSuccess, requestId } from "@/lib/api-response";

describe("api response contract", () => {
  it("يحافظ على معرف الطلب الوارد", () => {
    const request = new Request("data:text/plain,request", { headers: { "x-request-id": "trace-123" } });
    expect(requestId(request)).toBe("trace-123");
  });

  it("يعيد عقد نجاح موحدًا", async () => {
    const response = apiSuccess({ saved: true }, { id: "trace-success" });
    expect(response.status).toBe(200);
    expect(response.headers.get("x-request-id")).toBe("trace-success");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ ok: true, data: { saved: true }, requestId: "trace-success" });
  });

  it("يعيد عقد خطأ موحدًا دون تفاصيل داخلية", async () => {
    const response = apiErrorResponse(403, "FORBIDDEN", { id: "trace-error", details: { role: "RETAILER" } });
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ ok: false, error: { code: "FORBIDDEN", message: "لا تملك الصلاحية اللازمة لتنفيذ هذه العملية.", details: { role: "RETAILER" } }, requestId: "trace-error" });
  });

  it("يقرأ رمز الخطأ من العقد الجديد والصيغة الانتقالية", () => {
    expect(apiErrorCode({ ok: false, error: { code: "VALIDATION_ERROR", message: "x" }, requestId: "r" })).toBe("VALIDATION_ERROR");
    expect(apiErrorCode({ error: "LEGACY_ERROR" })).toBe("LEGACY_ERROR");
  });

  it("يفك حمولة النجاح ويدعم الاستجابة الانتقالية", () => {
    expect(apiData<{ id: string }>({ ok: true, data: { id: "p1" }, requestId: "r" })).toEqual({ id: "p1" });
    expect(apiData<string[]>(["p1"])).toEqual(["p1"]);
  });

  it("يرفض فك حمولة الخطأ برسالة آمنة", () => {
    expect(() => apiData({ ok: false, error: { code: "FORBIDDEN", message: "غير مسموح" }, requestId: "r" })).toThrow("غير مسموح");
  });

  it("يقرأ رسالة الخطأ الجديدة والانتقالية", () => {
    expect(apiErrorMessage({ error: { message: "رسالة موحدة" } }, "بديل")).toBe("رسالة موحدة");
    expect(apiErrorMessage({ error: "رسالة قديمة" }, "بديل")).toBe("رسالة قديمة");
    expect(apiErrorMessage({}, "بديل")).toBe("بديل");
  });
});
