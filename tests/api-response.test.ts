import { describe, expect, it } from "vitest";
import { apiErrorCode, apiErrorResponse, apiSuccess } from "@/lib/api-response";

describe("api response contract", () => {
  it("يعيد خطأ موحدًا مع request id", async () => {
    const response = apiErrorResponse(403, "FORBIDDEN", { id: "req-1" });
    expect(response.status).toBe(403);
    expect(response.headers.get("x-request-id")).toBe("req-1");
    const body = await response.json();
    expect(body).toMatchObject({ ok: false, error: { code: "FORBIDDEN" }, requestId: "req-1" });
    expect(apiErrorCode(body)).toBe("FORBIDDEN");
  });

  it("يعيد نجاحًا موحدًا ويقرأ صيغة الخطأ القديمة أثناء الانتقال", async () => {
    const response = apiSuccess({ value: 3 }, { id: "req-2" });
    expect(await response.json()).toEqual({ ok: true, data: { value: 3 }, requestId: "req-2" });
    expect(apiErrorCode({ error: "LEGACY_ERROR" })).toBe("LEGACY_ERROR");
  });
});
